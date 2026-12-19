import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { CenterScreen, ErrorBox, Logo } from "../components/ui";
import { createGame, findGameByCode, getHostedGames, rememberHostedGame } from "../lib/game";

export function Home() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"join" | "host" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hosted = getHostedGames();

  const join = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy("join");
    try {
      const game = await findGameByCode(code);
      if (!game) throw new Error(`Fant ikke noe spill med koden ${code} 🤔`);
      navigate(`/j/${game.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(null);
    }
  };

  const host = async () => {
    setError(null);
    setBusy("host");
    try {
      const game = await createGame();
      rememberHostedGame(game.code);
      navigate(`/tv/${game.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(null);
    }
  };

  return (
    <CenterScreen>
      <div className="pop-in">
        <Logo size="lg" />
        <p className="mt-3 text-lg text-snow/80">Guttas julebord · smak, stem og krangle 🍻</p>
      </div>

      <form onSubmit={join} className="card w-full max-w-sm space-y-4 p-6">
        <label className="block text-left text-lg font-semibold" htmlFor="code">
          Spillkode
        </label>
        <input
          id="code"
          className="input text-center text-4xl font-bold uppercase tracking-[0.4em]"
          value={code}
          maxLength={4}
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="ABCD"
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
        />
        <button className="btn w-full text-2xl" disabled={code.length !== 4 || busy !== null}>
          {busy === "join" ? "Leter… 🔎" : "Bli med! 🎉"}
        </button>
      </form>

      <ErrorBox message={error} />

      <div className="w-full max-w-sm space-y-3">
        <div className="text-snow/60">Er du vert og har en TV klar?</div>
        <button className="btn btn-green w-full" onClick={host} disabled={busy !== null}>
          {busy === "host" ? "Lager spill… ⏳" : "📺 Start nytt spill på TV-en"}
        </button>
        {hosted.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2 pt-1 text-sm">
            <span className="text-snow/60">Fortsett som vert:</span>
            {hosted.map((c) => (
              <button
                key={c}
                className="cursor-pointer rounded-full bg-white/10 px-3 py-1 font-bold transition hover:scale-105 hover:bg-gold hover:text-night active:scale-95"
                onClick={() => navigate(`/tv/${c}`)}
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </div>
    </CenterScreen>
  );
}
