import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";

// Service-role client: bypasses RLS, so it must never reach the browser
// (`import "server-only"` makes the build fail if a client component imports it).
// SUPABASE_URL_SERVER differs from the public URL only inside Docker, where
// localhost is the container itself (see .env.example).

let client: SupabaseClient<Database> | undefined;

export function serviceClient(): SupabaseClient<Database> {
  if (!client) {
    const url = process.env.SUPABASE_URL_SERVER || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("SUPABASE_URL_SERVER and SUPABASE_SERVICE_ROLE_KEY must be set");
    client = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}
