// deno-lint-ignore-file no-explicit-any
const brl = (c: number) => "R$ " + (c / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]!));

function dateLong(d: string) {
  const dt = new Date(d + "T12:00:00Z");
  return dt.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export async function sendExperienceTicketEmail(db: any, sessionId: string): Promise<void> {
  const { data: claimed, error: claimErr } = await db.from("experience_bookings")
    .update({ ticket_email_sent_at: new Date().toISOString() })
    .eq("stripe_checkout_session_id", sessionId).eq("status", "paid").is("ticket_email_sent_at", null)
    .select("*");
  if (claimErr) { console.error("[TICKET-EMAIL] claim", claimErr.message); return; }
  if (!claimed || claimed.length === 0) return;

  const ids = claimed.map((b: any) => b.id);
  const first = claimed[0];
  const release = () => db.from("experience_bookings").update({ ticket_email_sent_at: null }).in("id", ids);
  const log = (recipient: string, status: string, error_message: string | null) =>
    db.from("communication_logs").insert({
      event_type: "experience_ticket", channel: "email", reservation_id: first.reservation_id,
      restaurant_id: first.restaurant_id, recipient, status, error_message,
    });

  try {
    const expIds = [...new Set(claimed.map((b: any) => b.experience_id))];
    const [{ data: exps }, { data: resv }, { data: rest }] = await Promise.all([
      db.from("experiences").select("id, name, pricing_type, price_cents, platform_fee_payer, refund_policy, cancellation_hours").in("id", expIds),
      first.reservation_id
        ? db.from("reservations").select("date, time_slot, people_count, guest_name, guest_email").eq("id", first.reservation_id).maybeSingle()
        : Promise.resolve({ data: null }),
      db.from("restaurants").select("name, location, phone").eq("id", first.restaurant_id).maybeSingle(),
    ]);
    const expMap = new Map((exps ?? []).map((e: any) => [e.id, e]));
    const recipient = (first.guest_email || resv?.guest_email || "").trim();
    if (!recipient) { await log("", "skipped", "no_email"); return; }

    const restName = rest?.name ?? "o restaurante";
    const guestName = first.guest_name || resv?.guest_name || "cliente";
    const multi = expIds.length > 1;
    const firstExp: any = expMap.get(first.experience_id);
    const subject = multi ? `Ingressos confirmados em ${restName}` : `Ingresso confirmado: ${firstExp?.name ?? "Experiência"} em ${restName}`;

    let guestFee = 0, total = 0;
    const row = (l: string, r: string, bold = false) =>
      `<tr><td style="padding:6px 0;${bold ? "font-weight:bold;" : ""}">${l}</td><td style="padding:6px 0;text-align:right;${bold ? "font-weight:bold;color:#D84315;" : ""}">${r}</td></tr>`;
    const ticketRows = claimed.map((b: any) => {
      const e: any = expMap.get(b.experience_id);
      total += b.total_amount_cents || 0;
      const fee = e?.platform_fee_payer === "guest" ? (b.platform_fee_cents || 0) : 0;
      guestFee += fee;
      return row(`${esc(e?.name ?? "Experiência")} x ${b.people_count}`, brl((b.total_amount_cents || 0) - fee));
    }).join("");

    const policies = (exps ?? []).map((e: any) => {
      const parts: string[] = [];
      if (e.refund_policy) parts.push(esc(e.refund_policy));
      if (e.cancellation_hours) parts.push(`Cancelamento até ${e.cancellation_hours}h antes`);
      return parts.length ? `<p style="margin:6px 0;"><strong>${esc(e.name)}:</strong> ${parts.join(". ")}</p>` : "";
    }).join("");

    const h = (t: string) => `<h2 style="font-size:16px;color:#D84315;margin:24px 0 8px;">${t}</h2>`;
    const resvLines = [
      `<p style="margin:4px 0;"><strong>${esc(restName)}</strong></p>`,
      resv?.date ? `<p style="margin:4px 0;">${esc(dateLong(resv.date))}</p>` : "",
      resv?.time_slot ? `<p style="margin:4px 0;">Horário: ${esc(resv.time_slot)}</p>` : "",
      resv?.people_count ? `<p style="margin:4px 0;">Pessoas: ${resv.people_count}</p>` : "",
      rest?.location ? `<p style="margin:4px 0;">Endereço: ${esc(rest.location)}</p>` : "",
      rest?.phone ? `<p style="margin:4px 0;">Telefone: ${esc(rest.phone)}</p>` : "",
    ].join("");

    const html = `<div style="background:#F8F4EF;padding:24px 12px;font-family:Arial,sans-serif;color:#1C1C1C;">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:8px;padding:28px;">
<p style="font-size:16px;margin:0 0 8px;">Olá, ${esc(guestName)}. Seu pagamento foi confirmado.</p>
${h("Reserva")}${resvLines}
${h("Ingressos")}<table style="width:100%;border-collapse:collapse;font-size:14px;">${ticketRows}${guestFee > 0 ? row("Taxa de serviço", brl(guestFee)) : ""}${row("Total pago", brl(total), true)}</table>
${policies ? h("Política") + `<div style="font-size:14px;">${policies}</div>` : ""}
<hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
<p style="font-size:12px;margin:4px 0;">Código do pedido: ${esc(sessionId.slice(-8))}</p>
<p style="font-size:12px;margin:4px 0;">Dúvidas sobre a experiência? Fale direto com ${esc(restName)}${rest?.phone ? ": " + esc(rest.phone) : ""}.</p>
</div></div>`;

    const key = Deno.env.get("RESEND_API_KEY");
    if (!key) throw new Error("RESEND_API_KEY not configured");
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: "GoTabli <noreply@contato.gotabli.com>", to: [recipient], subject, html }),
    });
    if (!res.ok) {
      const body = await res.text();
      await release();
      await log(recipient, "failed", `[${res.status}] ${body}`.slice(0, 500));
      return;
    }
    await log(recipient, "sent", null);
  } catch (e) {
    console.error("[TICKET-EMAIL]", e);
    await release();
    await log(first.guest_email ?? "", "failed", String((e as Error)?.message ?? e).slice(0, 500));
  }
}
