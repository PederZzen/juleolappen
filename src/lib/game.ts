import { supabase } from "./supabase";
import type { Beer, Game, Player, Vote } from "./types";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // uten I og O

function randomCode(length = 4) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

function fail(error: { message: string } | null, fallback: string): never {
  throw new Error(error?.message || fallback);
}

export async function createGame(): Promise<Game> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const { data, error } = await supabase
      .from("games")
      .insert({ code: randomCode() })
      .select()
      .single();
    if (!error) return data as Game;
    if (error.code !== "23505") fail(error, "Kunne ikke lage spill");
  }
  throw new Error("Fant ingen ledig spillkode, prøv igjen");
}

export async function findGameByCode(code: string): Promise<Game | null> {
  const { data, error } = await supabase
    .from("games")
    .select("*")
    .eq("code", code.trim().toUpperCase())
    .maybeSingle();
  if (error) fail(error, "Kunne ikke hente spillet");
  return data as Game | null;
}

export async function joinGame(gameId: string, name: string, emoji: string): Promise<Player> {
  const { data, error } = await supabase
    .from("players")
    .insert({ game_id: gameId, name: name.trim(), emoji })
    .select()
    .single();
  if (!error) return data as Player;
  if (error.code === "23505") {
    const { data: updated, error: updateError } = await supabase
      .from("players")
      .update({ name: name.trim(), emoji })
      .eq("game_id", gameId)
      .select()
      .single();
    if (updateError) fail(updateError, "Kunne ikke bli med");
    return updated as Player;
  }
  fail(error, "Kunne ikke bli med");
}

export async function updatePlayer(id: string, patch: Partial<Pick<Player, "name" | "emoji">>) {
  const { error } = await supabase.from("players").update(patch).eq("id", id);
  if (error) fail(error, "Kunne ikke oppdatere spiller");
}

export async function removePlayer(id: string) {
  const { error } = await supabase.from("players").delete().eq("id", id);
  if (error) fail(error, "Kunne ikke fjerne spilleren");
}

export type BeerInput = Pick<Beer, "name" | "brewery" | "style" | "abv" | "image_url">;

export async function addBeer(gameId: string, playerId: string, input: BeerInput) {
  const { error } = await supabase
    .from("beers")
    .insert({ ...input, game_id: gameId, player_id: playerId });
  if (error) fail(error, "Kunne ikke lagre ølet");
}

export async function updateBeer(id: string, input: Partial<BeerInput>) {
  const { error } = await supabase.from("beers").update(input).eq("id", id);
  if (error) fail(error, "Kunne ikke oppdatere ølet");
}

export async function deleteBeer(id: string) {
  const { error } = await supabase.from("beers").delete().eq("id", id);
  if (error) fail(error, "Kunne ikke slette ølet");
}

export async function uploadBeerImage(gameId: string, image: Blob): Promise<string> {
  const path = `${gameId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from("beer-images")
    .upload(path, image, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) fail(error, "Kunne ikke laste opp bildet");
  return supabase.storage.from("beer-images").getPublicUrl(path).data.publicUrl;
}

async function updateGame(gameId: string, patch: Partial<Pick<Game, "status" | "current_beer_id">>) {
  const { error } = await supabase.from("games").update(patch).eq("id", gameId);
  if (error) fail(error, "Kunne ikke oppdatere spillet");
}

export async function startRound(gameId: string, beerId: string) {
  const { error } = await supabase
    .from("beers")
    .update({ tasted_at: new Date().toISOString() })
    .eq("id", beerId);
  if (error) fail(error, "Kunne ikke starte runden");
  await updateGame(gameId, { status: "round", current_beer_id: beerId });
}

export async function cancelRound(gameId: string, beerId: string) {
  await updateGame(gameId, { status: "lobby", current_beer_id: null });
  const { error } = await supabase.from("beers").update({ tasted_at: null }).eq("id", beerId);
  if (error) fail(error, "Kunne ikke legge ølet tilbake i køen");
}

export const revealRound = (gameId: string) => updateGame(gameId, { status: "reveal" });
export const backToLobby = (gameId: string) =>
  updateGame(gameId, { status: "lobby", current_beer_id: null });
export const finishGame = (gameId: string) =>
  updateGame(gameId, { status: "finished", current_beer_id: null });

export type VoteInput = Pick<Vote, "taste" | "look" | "smell" | "christmas" | "note">;

export async function submitVote(gameId: string, beerId: string, playerId: string, input: VoteInput) {
  const { error } = await supabase.from("votes").upsert(
    { ...input, game_id: gameId, beer_id: beerId, player_id: playerId },
    { onConflict: "beer_id,player_id" },
  );
  if (error) {
    if (error.code === "42501") throw new Error("Runden er stengt – verten har allerede avslørt 🙈");
    fail(error, "Kunne ikke sende stemmen");
  }
}

// ---------- Huskede ting i nettleseren ----------

const HOSTED_KEY = "juleol:hosted";
const PROFILE_KEY = "juleol:profile";

export function rememberHostedGame(code: string) {
  const codes = getHostedGames().filter((c) => c !== code);
  localStorage.setItem(HOSTED_KEY, JSON.stringify([code, ...codes].slice(0, 5)));
}

export function getHostedGames(): string[] {
  try {
    return JSON.parse(localStorage.getItem(HOSTED_KEY) || "[]");
  } catch {
    return [];
  }
}

export function rememberProfile(name: string, emoji: string) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify({ name, emoji }));
}

export function getProfile(): { name: string; emoji: string } | null {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY) || "null");
  } catch {
    return null;
  }
}
