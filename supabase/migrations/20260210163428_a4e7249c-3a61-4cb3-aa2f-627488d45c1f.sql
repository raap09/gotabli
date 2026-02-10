
-- Create notifications table for in-app notifications
CREATE TABLE public.notifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  type TEXT NOT NULL DEFAULT 'info',
  title TEXT NOT NULL,
  message TEXT,
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own notifications"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own notifications"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- Index for fast lookups
CREATE INDEX idx_notifications_user_read ON public.notifications (user_id, read, created_at DESC);

-- Trigger function: on new user signup, create notification for all superadmins + call edge function
CREATE OR REPLACE FUNCTION public.notify_superadmins_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _sa_record RECORD;
  _user_name TEXT;
  _user_email TEXT;
BEGIN
  _user_name := COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1));
  _user_email := NEW.email;

  -- Insert in-app notification for each superadmin
  FOR _sa_record IN
    SELECT ur.user_id FROM public.user_roles ur WHERE ur.role = 'superadmin'
  LOOP
    INSERT INTO public.notifications (user_id, type, title, message)
    VALUES (
      _sa_record.user_id,
      'new_user',
      'Novo usuário cadastrado',
      _user_name || ' (' || _user_email || ') se cadastrou na plataforma.'
    );
  END LOOP;

  -- Call edge function to send email (non-blocking via pg_net)
  PERFORM net.http_post(
    url := current_setting('app.settings.supabase_url', true) || '/functions/v1/notify-superadmin-new-user',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true)
    ),
    body := jsonb_build_object(
      'user_name', _user_name,
      'user_email', _user_email
    )
  );

  RETURN NEW;
END;
$$;

-- Attach trigger to auth.users AFTER INSERT (runs after handle_new_user)
CREATE TRIGGER on_new_user_notify_superadmins
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_superadmins_new_user();
