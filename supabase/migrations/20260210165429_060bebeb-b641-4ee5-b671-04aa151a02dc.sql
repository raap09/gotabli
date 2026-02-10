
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

  RETURN NEW;
END;
$$;
