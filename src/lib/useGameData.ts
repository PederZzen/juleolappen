import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";
import type { Beer, Game, Player, Vote } from "./types";

export interface GameData {
  game: Game | null;
  players: Player[];
  beers: Beer[];
  votes: Vote[];
  loading: boolean;
  error: string | null;
}

const EMPTY: GameData = { game: null, players: [], beers: [], votes: [], loading: true, error: null };

/**
 * Henter alt om ett spill og holder det oppdatert med Supabase Realtime.
 * Datamengden er liten, så vi henter bare alt på nytt ved hver endring.
 */
export function useGameData(gameId: string | undefined) {
  const [data, setData] = useState<GameData>(EMPTY);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    if (!gameId) return;
    const [game, players, beers, votes] = await Promise.all([
      supabase.from("games").select("*").eq("id", gameId).maybeSingle(),
      supabase.from("players").select("*").eq("game_id", gameId).order("created_at"),
      supabase.from("beers").select("*").eq("game_id", gameId).order("created_at"),
      supabase.from("votes").select("*").eq("game_id", gameId),
    ]);
    const error = game.error || players.error || beers.error || votes.error;
    setData((prev) => ({
      game: (game.data as Game | null) ?? prev.game,
      players: (players.data as Player[] | null) ?? prev.players,
      beers: ((beers.data as Beer[] | null) ?? prev.beers).map((b) => ({
        ...b,
        abv: b.abv == null ? null : Number(b.abv),
      })),
      votes: (votes.data as Vote[] | null) ?? prev.votes,
      loading: false,
      error: error?.message ?? null,
    }));
  }, [gameId]);

  const refresh = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(load, 120);
  }, [load]);

  useEffect(() => {
    if (!gameId) return;
    setData(EMPTY);
    load();

    const channel = supabase
      .channel(`game-${gameId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "games", filter: `id=eq.${gameId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "players", filter: `game_id=eq.${gameId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "beers", filter: `game_id=eq.${gameId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "votes", filter: `game_id=eq.${gameId}` }, refresh)
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "beers" }, refresh)
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "players" }, refresh)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          refresh();
          // Endringer i sekundene rett etter oppkobling kan gå tapt – hent én gang til.
          setTimeout(refresh, 2000);
        }
      });

    // Sikkerhetsnett: hent på nytt jevnlig og når skjermen vekkes igjen.
    const poll = setInterval(load, 15000);
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", load);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", load);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [gameId, load, refresh]);

  return { ...data, reload: load };
}
