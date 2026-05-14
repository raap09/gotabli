import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const BRIEFING_CRON_SECRET = Deno.env.get("BRIEFING_CRON_SECRET") ?? "";

function getTimeInTz(tz: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

function getDateInTz(tz: string): string {
  // YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function formatDateBR(tz: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: tz,
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

function normalizePhone(phone: string | null | undefined): string {
  if (!phone) return "";
  return phone.replace(/\D/g, "").slice(-8);
}

function isVip(tags: unknown): boolean {
  if (!Array.isArray(tags)) return false;
  return tags.some((t) => typeof t === "string" && t.toLowerCase().includes("vip"));
}

interface BriefingContext {
  restaurant: any;
  ownerProfile: any;
  reservations: any[];
  customersByPhone: Map<string, any>;
  experienceGroups: { name: string; count: number; time_slot: string }[];
  cfg: any;
  today: string;
}

async function buildContext(sbAdmin: any, cfg: any, today: string): Promise<BriefingContext | null> {
  const { data: restaurant } = await sbAdmin
    .from("restaurants")
    .select("id, name, phone, max_capacity_per_slot, owner_user_id")
    .eq("id", cfg.restaurant_id)
    .maybeSingle();
  if (!restaurant) return null;

  const { data: ownerProfile } = await sbAdmin
    .from("profiles")
    .select("email, name, phone")
    .eq("id", restaurant.owner_user_id)
    .maybeSingle();

  const { data: reservations = [] } = await sbAdmin
    .from("reservations")
    .select(
      "id, guest_name, guest_phone, guest_email, people_count, time_slot, date, status, notes, preferred_environment_id, environments:preferred_environment_id(name)"
    )
    .eq("restaurant_id", cfg.restaurant_id)
    .eq("date", today)
    .not("status", "in", "(cancelled,no_show)")
    .order("time_slot", { ascending: true });

  const phones = (reservations ?? [])
    .map((r: any) => r.guest_phone)
    .filter((p: string | null) => !!p);

  const customersByPhone = new Map<string, any>();
  if (phones.length) {
    const { data: customers = [] } = await sbAdmin
      .from("customers")
      .select("phone, tags, total_no_shows, name")
      .eq("restaurant_id", cfg.restaurant_id);
    for (const c of customers ?? []) {
      customersByPhone.set(normalizePhone(c.phone), c);
    }
  }

  const reservationIds = (reservations ?? []).map((r: any) => r.id);
  let experienceGroups: { name: string; count: number; time_slot: string }[] = [];
  if (reservationIds.length) {
    const { data: bookings = [] } = await sbAdmin
      .from("experience_bookings")
      .select(
        "experience_id, reservation_id, status, experiences:experience_id(name), reservations:reservation_id(time_slot)"
      )
      .eq("restaurant_id", cfg.restaurant_id)
      .in("reservation_id", reservationIds)
      .in("status", ["paid", "confirmed"]);

    const grouped = new Map<string, { name: string; count: number; time_slot: string }>();
    for (const b of bookings ?? []) {
      const key = b.experience_id;
      const existing = grouped.get(key);
      const time = b.reservations?.time_slot ?? "";
      if (existing) {
        existing.count += 1;
        if (time && (!existing.time_slot || time < existing.time_slot)) existing.time_slot = time;
      } else {
        grouped.set(key, {
          name: b.experiences?.name ?? "Experiência",
          count: 1,
          time_slot: time,
        });
      }
    }
    experienceGroups = Array.from(grouped.values());
  }

  return {
    restaurant,
    ownerProfile,
    reservations: reservations ?? [],
    customersByPhone,
    experienceGroups,
    cfg,
    today,
  };
}

function buildSummary(ctx: BriefingContext) {
  const total = ctx.reservations.length;
  const confirmed = ctx.reservations.filter((r) => ["confirmed", "checked_in"].includes(r.status)).length;
  const pending = ctx.reservations.filter((r) => r.status === "pending").length;
  const people = ctx.reservations.reduce((s, r) => s + (r.people_count || 0), 0);
  const cap = ctx.restaurant.max_capacity_per_slot;
  return { total, confirmed, pending, people, cap };
}

function buildAlerts(ctx: BriefingContext): string[] {
  const threshold = ctx.cfg.large_group_threshold;
  const alerts: string[] = [];
  for (const r of ctx.reservations) {
    const c = ctx.customersByPhone.get(normalizePhone(r.guest_phone));
    if (c?.total_no_shows && c.total_no_shows > 0) {
      alerts.push(`⚠️ ${r.guest_name} — ${c.total_no_shows} no-show(s) anteriores`);
    }
    if (c && isVip(c.tags)) {
      alerts.push(`⭐ ${r.guest_name} — Cliente VIP`);
    }
    if (threshold && r.people_count >= threshold) {
      alerts.push(`👥 ${r.guest_name} — Grupo grande (${r.people_count} pessoas) às ${r.time_slot}`);
    }
  }
  return alerts;
}

function buildWhatsAppText(ctx: BriefingContext): string {
  const dateStr = formatDateBR(ctx.cfg.timezone);
  const lines: string[] = [];
  lines.push(`📋 *Briefing GoTabli* — ${ctx.restaurant.name}`);
  lines.push(`📅 ${dateStr}`);
  lines.push("");

  const s = buildSummary(ctx);
  if (s.total === 0) {
    lines.push("Nenhuma reserva agendada para hoje.");
  } else {
    const capStr = s.cap && s.cap > 0 ? `${s.cap}` : "—";
    const pct = s.cap && s.cap > 0 ? ` (${Math.round((s.people / s.cap) * 100)}%)` : "";
    lines.push("*Resumo*");
    lines.push(`• Total: ${s.total}`);
    lines.push(`• Confirmadas: ${s.confirmed}`);
    lines.push(`• Pendentes: ${s.pending}`);
    lines.push(`• Pessoas: ${s.people}/${capStr}${pct}`);
    lines.push("");
    lines.push("*Agenda*");
    for (const r of ctx.reservations) {
      const env = r.environments?.name ?? "—";
      lines.push(`${r.time_slot} — ${r.guest_name} · ${r.people_count}p · ${env}`);
      if (r.notes) lines.push(`   ↳ ${r.notes}`);
    }
  }

  const alerts = buildAlerts(ctx);
  if (alerts.length) {
    lines.push("");
    lines.push("*Alertas*");
    for (const a of alerts) lines.push(`• ${a}`);
  }

  if (ctx.experienceGroups.length) {
    lines.push("");
    lines.push("*Experiências*");
    for (const e of ctx.experienceGroups) {
      lines.push(`• ${e.name} · ${e.count} reserva(s)${e.time_slot ? ` · ${e.time_slot}` : ""}`);
    }
  }

  lines.push("");
  lines.push("—");
  lines.push("GoTabli · gotabli.app");
  return lines.join("\n");
}

function buildEmailHtml(ctx: BriefingContext): string {
  const dateStr = formatDateBR(ctx.cfg.timezone);
  const s = buildSummary(ctx);
  const alerts = buildAlerts(ctx);
  const fontH = "'Playfair Display', Georgia, serif";
  const fontB = "'DM Sans', Arial, sans-serif";
  const accent = "#D84315";
  const body = "#1C1C1C";

  const hr = `<hr style="border:none;border-top:1px solid rgba(216,67,21,0.3);margin:24px 0">`;

  let summaryHtml: string;
  if (s.total === 0) {
    summaryHtml = `<p style="margin:0;color:${body};font-family:${fontB};">Nenhuma reserva agendada para hoje.</p>`;
  } else {
    const capStr = s.cap && s.cap > 0 ? `${s.cap}` : "—";
    const pct = s.cap && s.cap > 0 ? ` (${Math.round((s.people / s.cap) * 100)}%)` : "";
    summaryHtml = `
      <table style="width:100%;border-collapse:collapse;font-family:${fontB};color:${body};">
        <tr><td style="padding:6px 0;">Total de reservas</td><td style="padding:6px 0;font-weight:600;text-align:right;">${s.total}</td></tr>
        <tr><td style="padding:6px 0;">Confirmadas</td><td style="padding:6px 0;font-weight:600;text-align:right;">${s.confirmed}</td></tr>
        <tr><td style="padding:6px 0;">Pendentes</td><td style="padding:6px 0;font-weight:600;text-align:right;">${s.pending}</td></tr>
        <tr><td style="padding:6px 0;">Pessoas esperadas</td><td style="padding:6px 0;font-weight:600;text-align:right;">${s.people}/${capStr}${pct}</td></tr>
      </table>`;
  }

  const agendaHtml = s.total === 0
    ? ""
    : `${hr}
       <h2 style="font-family:${fontH};color:${accent};margin:0 0 12px;font-size:20px;">Agenda</h2>
       <table style="width:100%;border-collapse:collapse;font-family:${fontB};color:${body};">
         ${ctx.reservations.map((r) => {
           const env = r.environments?.name ?? "—";
           const notes = r.notes ? `<div style="color:#666;font-size:13px;margin-top:4px;">↳ ${r.notes}</div>` : "";
           return `<tr style="border-bottom:1px solid #F8F4EF;">
             <td style="padding:10px 8px 10px 0;font-weight:600;white-space:nowrap;">${r.time_slot}</td>
             <td style="padding:10px 0;">
               <div>${r.guest_name} · ${r.people_count} pessoas · ${env}</div>${notes}
             </td>
           </tr>`;
         }).join("")}
       </table>`;

  const alertsHtml = alerts.length === 0
    ? ""
    : `${hr}
       <h2 style="font-family:${fontH};color:${accent};margin:0 0 12px;font-size:20px;">Alertas</h2>
       ${alerts.map((a) => `<div style="border-left:3px solid ${accent};padding:8px 12px;background:#FDF1E8;margin:8px 0;font-family:${fontB};color:${body};">${a}</div>`).join("")}`;

  const expHtml = ctx.experienceGroups.length === 0
    ? ""
    : `${hr}
       <h2 style="font-family:${fontH};color:${accent};margin:0 0 12px;font-size:20px;">Experiências</h2>
       <ul style="font-family:${fontB};color:${body};padding-left:20px;margin:0;">
         ${ctx.experienceGroups.map((e) => `<li style="margin:4px 0;">${e.name} · ${e.count} reserva(s)${e.time_slot ? ` · ${e.time_slot}` : ""}</li>`).join("")}
       </ul>`;

  return `<!doctype html>
<html><body style="margin:0;padding:24px;background:#F8F4EF;">
  <div style="max-width:600px;margin:0 auto;background:#fff;padding:32px;border-radius:12px;">
    <h1 style="font-family:${fontH};color:${accent};margin:0 0 4px;font-size:26px;">📋 Briefing do dia</h1>
    <div style="font-family:${fontB};color:${body};font-size:14px;">${ctx.restaurant.name} — ${dateStr}</div>
    ${hr}
    <h2 style="font-family:${fontH};color:${accent};margin:0 0 12px;font-size:20px;">Resumo</h2>
    ${summaryHtml}
    ${agendaHtml}
    ${alertsHtml}
    ${expHtml}
    ${hr}
    <p style="font-family:${fontB};color:#888;font-size:12px;margin:0;text-align:center;">
      GoTabli · <a href="https://gotabli.app" style="color:${accent};text-decoration:none;">gotabli.app</a>
    </p>
  </div>
</body></html>`;
}

async function sendBriefing(sbAdmin: any, cfg: any, today: string, _opts: { isForce: boolean }) {
  const ctx = await buildContext(sbAdmin, cfg, today);
  const results: { channel: string; status: string; error?: string }[] = [];
  if (!ctx) {
    return { results, anySent: false };
  }

  const channels: string[] = Array.isArray(cfg.channels) ? cfg.channels : [];

  // ---- WhatsApp ----
  if (channels.includes("whatsapp")) {
    // Resolve recipient: establishment_config.phone → restaurants.phone → profiles.phone
    const pickPhone = (v: unknown): string | null => {
      if (typeof v !== "string") return null;
      const t = v.trim();
      return t.length > 0 ? t : null;
    };
    let estPhone: string | null = null;
    try {
      const { data: estCfg } = await sbAdmin
        .from("establishment_config")
        .select("config")
        .eq("establishment_id", cfg.restaurant_id)
        .maybeSingle();
      estPhone = pickPhone((estCfg?.config as any)?.phone);
    } catch (_e) {
      estPhone = null;
    }
    const recipient =
      estPhone ||
      pickPhone(ctx.restaurant?.phone) ||
      pickPhone(ctx.ownerProfile?.phone);
    if (!recipient) {
      console.warn(`[briefing] no phone for restaurant ${cfg.restaurant_id}`);
    } else {
      try {
        const SID = Deno.env.get("TWILIO_ACCOUNT_SID");
        const TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN");
        const FROM = Deno.env.get("TWILIO_WHATSAPP_NUMBER");
        const CONTENT_SID = Deno.env.get("BRIEFING_WHATSAPP_CONTENT_SID");
        if (!SID || !TOKEN || !FROM) throw new Error("Twilio credentials not configured");

        const toNumber = recipient.startsWith("+") ? recipient : `+55${recipient.replace(/\D/g, "")}`;
        const fromNumber = FROM.startsWith("whatsapp:") ? FROM : `whatsapp:${FROM}`;

        let body: URLSearchParams;
        if (CONTENT_SID) {
          const dateStr = formatDateBR(ctx.cfg.timezone);
          const s = buildSummary(ctx);
          const alerts = buildAlerts(ctx);
          const capacityStr =
            s.cap && s.cap > 0
              ? `${s.people}/${s.cap} (${Math.round((s.people / s.cap) * 100)}%)`
              : `${s.people} pessoas`;
          const alertStr =
            alerts.length > 0
              ? `⚠️ ${alerts.length} alerta(s) — abra a agenda`
              : "Sem alertas";
          const contentVariables = JSON.stringify({
            "1": ctx.restaurant.name,
            "2": dateStr,
            "3": String(s.total),
            "4": String(s.confirmed),
            "5": String(s.pending),
            "6": capacityStr,
            "7": alertStr,
          });
          body = new URLSearchParams({
            From: fromNumber,
            To: `whatsapp:${toNumber}`,
            ContentSid: CONTENT_SID,
            ContentVariables: contentVariables,
          });
        } else {
          console.warn(
            "BRIEFING_WHATSAPP_CONTENT_SID não configurado, usando freeform (só funciona dentro da janela de 24h)"
          );
          body = new URLSearchParams({
            From: fromNumber,
            To: `whatsapp:${toNumber}`,
            Body: buildWhatsAppText(ctx),
          });
        }

        const twRes = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${SID}/Messages.json`,
          {
            method: "POST",
            headers: {
              Authorization: `Basic ${btoa(`${SID}:${TOKEN}`)}`,
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: body.toString(),
          }
        );
        if (!twRes.ok) {
          const t = await twRes.text();
          throw new Error(`Twilio [${twRes.status}]: ${t}`);
        }
        results.push({ channel: "whatsapp", status: "sent" });
        await sbAdmin.from("communication_logs").insert({
          restaurant_id: cfg.restaurant_id,
          event_type: "daily_briefing",
          channel: "whatsapp",
          recipient: toNumber,
          status: "sent",
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error("[briefing] whatsapp failed:", msg);
        results.push({ channel: "whatsapp", status: "failed", error: msg });
        await sbAdmin.from("communication_logs").insert({
          restaurant_id: cfg.restaurant_id,
          event_type: "daily_briefing",
          channel: "whatsapp",
          recipient: recipient,
          status: "failed",
          error_message: msg,
        });
      }
    }
  }

  // ---- Email ----
  if (channels.includes("email")) {
    const recipient = ctx.ownerProfile?.email;
    if (!recipient) {
      console.warn(`[briefing] no email for restaurant ${cfg.restaurant_id}`);
    } else {
      try {
        const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
        if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY not configured");
        const resend = new Resend(RESEND_API_KEY);
        await resend.emails.send({
          from: "GoTabli <noreply@contato.gotabli.com>",
          to: [recipient],
          subject: `📋 Briefing do dia — ${ctx.restaurant.name}`,
          html: buildEmailHtml(ctx),
        });
        results.push({ channel: "email", status: "sent" });
        await sbAdmin.from("communication_logs").insert({
          restaurant_id: cfg.restaurant_id,
          event_type: "daily_briefing",
          channel: "email",
          recipient,
          status: "sent",
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error("[briefing] email failed:", msg);
        results.push({ channel: "email", status: "failed", error: msg });
        await sbAdmin.from("communication_logs").insert({
          restaurant_id: cfg.restaurant_id,
          event_type: "daily_briefing",
          channel: "email",
          recipient,
          status: "failed",
          error_message: msg,
        });
      }
    }
  }

  const anySent = results.some((r) => r.status === "sent");
  return { results, anySent };
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  // Parse body (optional)
  let body: any = {};
  try {
    const raw = await req.text();
    body = raw ? JSON.parse(raw) : {};
  } catch {
    body = {};
  }

  // Service-role client for ALL DB operations
  const sbAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  // ---- Force mode ----
  if (body?.force === true && body?.restaurant_id) {
    try {
      const authHeader = req.headers.get("authorization") || req.headers.get("Authorization") || "";
      const token = authHeader.toLowerCase().startsWith("bearer ")
        ? authHeader.slice(7).trim()
        : "";
      if (!token) return json({ error: "missing bearer token" }, 401);

      let authorized = false;
      if (token === SUPABASE_SERVICE_ROLE_KEY) {
        authorized = true;
      } else {
        const sbUser = createClient(
          Deno.env.get('SUPABASE_URL')!,
          Deno.env.get('SUPABASE_ANON_KEY')!,
          { global: { headers: { Authorization: `Bearer ${token}` } } }
        );
        const { data: userRes } = await sbUser.auth.getUser();
        const userId = userRes?.user?.id;
        if (userId) {
          const { data: r } = await sbAdmin
            .from("restaurants")
            .select("id, owner_user_id")
            .eq("id", body.restaurant_id)
            .maybeSingle();
          if (r && r.owner_user_id === userId) authorized = true;
          if (!authorized) {
            const { data: roleRow } = await sbAdmin
              .from("user_roles")
              .select("role")
              .eq("user_id", userId)
              .eq("role", "superadmin")
              .maybeSingle();
            if (roleRow) authorized = true;
          }
        }
      }
      if (!authorized) return json({ error: "forbidden" }, 403);

      const { data: cfg } = await sbAdmin
        .from("daily_briefing_config")
        .select("*")
        .eq("restaurant_id", body.restaurant_id)
        .maybeSingle();
      if (!cfg) return json({ error: "config not found" }, 404);

      const today = getDateInTz(cfg.timezone);
      const out = await sendBriefing(sbAdmin, cfg, today, { isForce: true });
      return json({ success: true, results: out.results });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("[briefing] force error:", msg);
      return json({ error: msg }, 500);
    }
  }

  // ---- Dispatcher mode ----
  try {
    const cronSecret = req.headers.get("x-cron-secret") || req.headers.get("X-Cron-Secret");
    if (!cronSecret || cronSecret !== BRIEFING_CRON_SECRET) {
      return json({ error: "unauthorized" }, 401);
    }

    const { data: configs = [] } = await sbAdmin
      .from("daily_briefing_config")
      .select("*")
      .eq("enabled", true);

    let processed = 0;
    let sent = 0;
    let skipped = 0;

    for (const cfg of configs ?? []) {
      const nowHHMM = getTimeInTz(cfg.timezone);
      const target = (cfg.send_time || "").slice(0, 5);
      if (nowHHMM !== target) {
        skipped++;
        continue;
      }
      const today = getDateInTz(cfg.timezone);

      // Atomic claim using service-role client
      const { data: claim, error: claimErr } = await sbAdmin
        .from("daily_briefing_config")
        .update({ last_sent_date: today })
        .eq("id", cfg.id)
        .eq("enabled", true)
        .or(`last_sent_date.is.null,last_sent_date.lt.${today}`)
        .select("id");
      if (claimErr) {
        console.error("[briefing] claim error:", claimErr.message);
        skipped++;
        continue;
      }
      if (!claim || claim.length === 0) {
        skipped++;
        continue;
      }

      processed++;
      try {
        const out = await sendBriefing(sbAdmin, cfg, today, { isForce: false });
        if (out.anySent) sent++;
      } catch (e) {
        console.error("[briefing] sendBriefing error:", e instanceof Error ? e.message : e);
      }
    }

    return json({ processed, sent, skipped });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[briefing] dispatcher error:", msg);
    return json({ error: msg }, 500);
  }
});