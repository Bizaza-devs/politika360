"use client";

// The Supabase client, only when the site was built with NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
// (GitHub Actions variables; both are public by design: Row Level Security protects the data, see
// supabase/migrations). Without them the site keeps everything in this browser and accounts stay "coming soon".
// The library is loaded on demand, so readers who never open the account panel do not download it.
import type { SupabaseClient } from "@supabase/supabase-js";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
export const accountsEnabled = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

let client: Promise<SupabaseClient | null> | null = null;

export function getSupabase(): Promise<SupabaseClient | null> {
  if (!accountsEnabled) return Promise.resolve(null);
  client ??= import("@supabase/supabase-js")
    .then(({ createClient }) =>
      createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "p360-auth" } }),
    )
    .catch(() => null);
  return client;
}
