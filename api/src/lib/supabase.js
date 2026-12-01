import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = process.env.SUPABASE_ANON_KEY;

if (!url || !serviceRoleKey) {
  console.error("[config] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in env");
  process.exit(1);
}

const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };

// Service-role client for trusted backend data access and Auth admin calls.
export const supabase = createClient(url, serviceRoleKey, clientOptions);

// Signing in stores the user's session on the client, so each sign-in uses a
// short-lived client instead of the shared service-role client.
export function createSignInClient() {
  return createClient(url, anonKey || serviceRoleKey, clientOptions);
}
