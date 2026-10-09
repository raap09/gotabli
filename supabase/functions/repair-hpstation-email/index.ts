import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

Deno.serve(async (req) => {
  const respond = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return respond(405, { error: "method_not_allowed" });
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = req.headers.get("Authorization");
  if (!url || !key || !authorization?.startsWith("Bearer ")) return respond(401, { error: "unauthorized" });
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await admin.auth.getUser(authorization.slice(7));
  if (authError || !auth.user) return respond(401, { error: "unauthorized" });
  const { data: roles, error: roleError } = await admin.from("user_roles").select("role").eq("user_id", auth.user.id);
  if (roleError || !roles?.some((r) => r.role === "superadmin")) return respond(403, { error: "forbidden" });
  const targetId = "1220bd47-39b5-4079-8a72-e34abcd1020d";
  const targetEmail = "station@hpstation.com.br";
  const { data: restaurant, error: restaurantError } = await admin.from("restaurants").select("owner_user_id").eq("id", "64c81703-9b11-46f1-94a1-204b2307abd0").single();
  if (restaurantError || restaurant?.owner_user_id !== targetId) return respond(409, { error: "ownership_changed" });
  const { data: current, error: currentError } = await admin.auth.admin.getUserById(targetId);
  if (currentError || !current.user || !["gerencia@hpstation.com.br", targetEmail].includes(current.user.email ?? "")) return respond(409, { error: "account_changed" });
  const { error: updateError } = await admin.auth.admin.updateUserById(targetId, { email: targetEmail, email_confirm: true });
  if (updateError) return respond(409, { error: "email_update_failed" });
  const { error: profileError } = await admin.from("profiles").update({ email: targetEmail }).eq("id", targetId);
  if (profileError) return respond(500, { error: "profile_sync_failed" });
  return respond(200, { success: true });
});