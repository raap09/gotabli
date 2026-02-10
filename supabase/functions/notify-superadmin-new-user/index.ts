import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { user_name, user_email } = await req.json();
    console.log("New user notification:", { user_name, user_email });

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Get all superadmin user IDs
    const { data: saRoles } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "superadmin");

    if (!saRoles || saRoles.length === 0) {
      console.log("No superadmins found, skipping email");
      return new Response(JSON.stringify({ ok: true, skipped: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get their emails from profiles
    const saIds = saRoles.map((r) => r.user_id);
    const { data: profiles } = await supabase
      .from("profiles")
      .select("email")
      .in("id", saIds);

    const emails = (profiles ?? [])
      .map((p) => p.email)
      .filter((e): e is string => !!e);

    if (emails.length === 0) {
      console.log("No superadmin emails found");
      return new Response(JSON.stringify({ ok: true, skipped: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const resendKey = Deno.env.get("RESEND_API_KEY");
    if (!resendKey) {
      console.error("RESEND_API_KEY not configured");
      return new Response(JSON.stringify({ error: "RESEND_API_KEY missing" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const resend = new Resend(resendKey);

    const { error } = await resend.emails.send({
      from: "GoTabli <noreply@contato.gotabli.com>",
      to: emails,
      subject: `Novo usuário: ${user_name}`,
      html: `
        <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto;">
          <h2 style="color: #333;">🆕 Novo usuário cadastrado</h2>
          <p><strong>Nome:</strong> ${user_name}</p>
          <p><strong>Email:</strong> ${user_email}</p>
          <p style="color: #888; font-size: 13px;">Esta é uma notificação automática do GoTabli.</p>
        </div>
      `,
    });

    if (error) {
      console.error("Resend error:", error);
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log("Email sent to superadmins:", emails);
    return new Response(JSON.stringify({ ok: true, sent_to: emails }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("Error:", err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
