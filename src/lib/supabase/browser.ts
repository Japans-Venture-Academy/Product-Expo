import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";

// Anon client used by phones to poll `event_state` and `investment_totals`.
// The anon key is public by design: RLS and grants limit it to those two reads.

let client: SupabaseClient<Database> | undefined;

export function browserClient(): SupabaseClient<Database> {
  if (!client) {
    client = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
    );
  }
  return client;
}
