import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface ManualRequest {
  userId?: string;
  step?: number;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
  if (!RESEND_API_KEY) {
    return new Response(JSON.stringify({ error: "RESEND_API_KEY not configured" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const resend = new Resend(RESEND_API_KEY);

  try {
    // Require an authenticated superadmin (manual trigger from dashboard)
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const token = authHeader.slice(7);
    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser(token);
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: isSuper } = await userClient.rpc("is_superadmin");
    if (!isSuper) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let manualUserId: string | undefined;
    let manualStep: number | undefined;

    // Check if manual trigger (POST with body)
    if (req.method === "POST") {
      try {
        const body = await req.json() as ManualRequest;
        manualUserId = body.userId;
        manualStep = body.step;
      } catch {
        // Empty body = cron trigger
      }
    }

    // Fetch all profiles that are NOT soft-deleted
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, name, email, created_at, deleted_at")
      .is("deleted_at", null);

    if (!profiles || profiles.length === 0) {
      return new Response(JSON.stringify({ sent: 0 }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch all restaurants
    const { data: restaurants } = await supabase
      .from("restaurants")
      .select("id, owner_user_id, status, created_at");

    // Fetch all reservations (just ids and restaurant_id)
    const { data: reservations } = await supabase
      .from("reservations")
      .select("id, restaurant_id")
      .limit(10000);

    // Fetch already-sent reminders
    const { data: sentReminders } = await supabase
      .from("onboarding_reminders")
      .select("user_id, reminder_step");

    const sentMap = new Set(
      (sentReminders ?? []).map((r) => `${r.user_id}_${r.reminder_step}`)
    );

    const restaurantsByOwner = new Map<string, typeof restaurants>();
    (restaurants ?? []).forEach((r) => {
      const list = restaurantsByOwner.get(r.owner_user_id) ?? [];
      list.push(r);
      restaurantsByOwner.set(r.owner_user_id, list);
    });

    const restaurantIds = new Set((restaurants ?? []).map((r) => r.id));
    const restaurantsWithReservations = new Set(
      (reservations ?? []).filter((r) => restaurantIds.has(r.restaurant_id)).map((r) => r.restaurant_id)
    );

    const now = new Date();
    let sentCount = 0;

    for (const profile of profiles) {
      if (!profile.email) continue;
      if (manualUserId && profile.id !== manualUserId) continue;

      const daysSinceCreation = Math.floor(
        (now.getTime() - new Date(profile.created_at).getTime()) / (1000 * 60 * 60 * 24)
      );

      const userRestaurants = restaurantsByOwner.get(profile.id) ?? [];
      const hasRestaurant = userRestaurants.length > 0;
      const hasApprovedRestaurant = userRestaurants.some((r) => r.status === "approved");
      const hasReservation = userRestaurants.some((r) => restaurantsWithReservations.has(r.id));

      // Determine onboarding stage
      let stage: string;
      if (!hasRestaurant) {
        stage = "no_restaurant";
      } else if (!hasApprovedRestaurant) {
        stage = "no_approval";
      } else if (!hasReservation) {
        stage = "no_reservation";
      } else {
        // Onboarding complete - skip
        continue;
      }

      // Determine which step to send
      const stepsToSend: number[] = [];
      if (manualStep) {
        stepsToSend.push(manualStep);
      } else {
        if (daysSinceCreation >= 1) stepsToSend.push(1);
        if (daysSinceCreation >= 3) stepsToSend.push(2);
        if (daysSinceCreation >= 7) stepsToSend.push(3);
      }

      for (const step of stepsToSend) {
        const key = `${profile.id}_${step}`;
        if (sentMap.has(key) && !manualStep) continue;

        const { subject, html } = getEmailContent(step, profile.name, stage);

        try {
          await resend.emails.send({
            from: "GoTabli <noreply@contato.gotabli.com>",
            to: [profile.email],
            subject,
            html,
          });

          // Record in onboarding_reminders (upsert for manual re-sends)
          await supabase.from("onboarding_reminders").upsert(
            {
              user_id: profile.id,
              reminder_step: step,
              email_sent_to: profile.email,
              onboarding_stage: stage,
              sent_at: new Date().toISOString(),
            },
            { onConflict: "user_id,reminder_step" }
          );

          // Log to communication_logs for visibility in Communications debug page
          await supabase.from("communication_logs").insert({
            reservation_id: null,
            restaurant_id: userRestaurants.length > 0 ? userRestaurants[0].id : null,
            event_type: `onboarding_step_${step}`,
            channel: "email",
            recipient: profile.email,
            status: "sent",
          });

          sentCount++;
          console.log(`Onboarding email step ${step} sent to ${profile.email} (stage: ${stage})`);
        } catch (emailErr) {
          console.error(`Failed to send onboarding email to ${profile.email}:`, emailErr);
          // Log failure to communication_logs
          await supabase.from("communication_logs").insert({
            reservation_id: null,
            restaurant_id: userRestaurants.length > 0 ? userRestaurants[0].id : null,
            event_type: `onboarding_step_${step}`,
            channel: "email",
            recipient: profile.email,
            status: "failed",
            error_message: emailErr instanceof Error ? emailErr.message : "Unknown error",
          });
        }
      }
    }

    return new Response(JSON.stringify({ success: true, sent: sentCount }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("Error in onboarding reminders:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function getEmailContent(step: number, userName: string, stage: string) {
  const name = userName || "lá";
  const stageMessage = {
    no_restaurant: "cadastrar seu restaurante",
    no_approval: "finalizar o cadastro do seu restaurante",
    no_reservation: "receber sua primeira reserva",
  }[stage] ?? "completar seu cadastro";

  if (step === 1) {
    return {
      subject: "👋 Complete seu cadastro no GoTabli",
      html: `
        <div style="font-family:sans-serif;max-width:500px;margin:auto;">
          <h2 style="color:#2563eb;">Olá, ${name}!</h2>
          <p>Percebemos que você criou sua conta no <strong>GoTabli</strong> mas ainda não terminou de ${stageMessage}.</p>
          <p>É rápido e simples! Em poucos minutos você terá seu sistema de reservas funcionando.</p>
          <div style="text-align:center;margin:24px 0;">
            <a href="https://gotabli.lovable.app" style="display:inline-block;padding:12px 32px;background:#2563eb;color:white;text-decoration:none;border-radius:8px;font-weight:600;">Completar cadastro</a>
          </div>
          <p style="color:#666;font-size:14px;">Se precisar de ajuda, basta responder a este email.</p>
        </div>
      `,
    };
  }

  if (step === 2) {
    return {
      subject: "🚀 Ative seu sistema de reservas em minutos",
      html: `
        <div style="font-family:sans-serif;max-width:500px;margin:auto;">
          <h2 style="color:#2563eb;">Falta pouco, ${name}!</h2>
          <p>Seu restaurante pode estar recebendo reservas agora mesmo. Aqui está o que o GoTabli oferece:</p>
          <ul style="line-height:2;">
            <li>✅ Reservas online 24/7</li>
            <li>✅ Confirmações automáticas por email e WhatsApp</li>
            <li>✅ Painel completo de gestão</li>
            <li>✅ Redução de no-show</li>
          </ul>
          <div style="text-align:center;margin:24px 0;">
            <a href="https://gotabli.lovable.app" style="display:inline-block;padding:12px 32px;background:#2563eb;color:white;text-decoration:none;border-radius:8px;font-weight:600;">Começar agora</a>
          </div>
          <p style="color:#666;font-size:14px;">Precisa de ajuda para ${stageMessage}? Responda este email!</p>
        </div>
      `,
    };
  }

  // step === 3
  return {
    subject: "⏰ Última chance: ative seu GoTabli hoje",
    html: `
      <div style="font-family:sans-serif;max-width:500px;margin:auto;">
        <h2 style="color:#dc2626;">${name}, seu período de ativação está acabando</h2>
        <p>Já faz uma semana que você criou sua conta. Não queremos que você perca a oportunidade de modernizar a gestão de reservas do seu restaurante.</p>
        <p><strong>Precisa de suporte?</strong> Nossa equipe está pronta para te ajudar a configurar tudo em poucos minutos.</p>
        <div style="text-align:center;margin:24px 0;">
          <a href="https://gotabli.lovable.app" style="display:inline-block;padding:12px 32px;background:#dc2626;color:white;text-decoration:none;border-radius:8px;font-weight:600;">Ativar agora</a>
        </div>
        <p style="color:#666;font-size:14px;">Responda este email e receba ajuda personalizada.</p>
      </div>
    `,
  };
}
