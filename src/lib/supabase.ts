import { createClient } from "@supabase/supabase-js";

const rawUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
// Tåler at man limer inn REST-adressen (…/rest/v1/) i stedet for prosjekt-URL-en.
const url = rawUrl?.trim().replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "");
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isConfigured = Boolean(url && anonKey && !url.includes("ditt-prosjekt"));

export const supabase = createClient(url || "http://localhost:54321", anonKey || "mangler-nokkel", {
  auth: { persistSession: true, autoRefreshToken: true },
});

/** Sørger for at nettleseren har en anonym bruker. Returnerer bruker-ID. */
export async function ensureSession(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session.user.id;
  const { data: signIn, error } = await supabase.auth.signInAnonymously();
  if (error || !signIn.user) throw error ?? new Error("Kunne ikke logge inn anonymt");
  return signIn.user.id;
}
