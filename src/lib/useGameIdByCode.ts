import { useEffect, useState } from "react";
import { findGameByCode } from "./game";
import type { Game } from "./types";

/** Slår opp spill-ID fra koden i URL-en. */
export function useGameIdByCode(code: string | undefined) {
  const [game, setGame] = useState<Game | null>(null);
  const [state, setState] = useState<"loading" | "found" | "missing" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code) return;
    setState("loading");
    findGameByCode(code)
      .then((g) => {
        setGame(g);
        setState(g ? "found" : "missing");
      })
      .catch((e: Error) => {
        setError(e.message);
        setState("error");
      });
  }, [code]);

  return { gameId: game?.id, state, error };
}
