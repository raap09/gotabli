import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
export const stripe = () => new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", { apiVersion: "2025-08-27.basil" });
export const admin = () =>
  createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });

/** Returns true if the bearer token belongs to the restaurant owner or a superadmin. */
export async function canManageRestaurant(req: Request, restaurantId: string): Promise<boolean> {
  const token = req.headers.get("Authorization")?.replace("Bearer ", "");
  if (!token) return false;
  const db = admin();
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return false;
  const { data: r } = await db.from("restaurants").select("owner_user_id").eq("id", restaurantId).maybeSingle();
  if (r?.owner_user_id === user.id) return true;
  const { data: role } = await db.from("user_roles").select("id").eq("user_id", user.id).eq("role", "superadmin").maybeSingle();
  return !!role;
}
