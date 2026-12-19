import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { useUserId } from "../App";
import { CategoryBars } from "../components/Rating";
import { PodiumReveal } from "../components/PodiumReveal";
import { SpinWheel } from "../components/SpinWheel";
import { StatsView } from "../components/StatsView";
import { BeerImage, BeerMeta, CenterScreen, ErrorBox, Logo, PlayerChip, Spinner } from "../components/ui";
import {
  backToLobby,
  cancelRound,
  deleteBeer,
  finishGame,
  rememberHostedGame,
  removePlayer,
  revealRound,
  startRound,
} from "../lib/game";
import { celebrate, isMuted, playJingle, playPop, setMuted, stopSounds } from "../lib/fx";
import { computeStats, fmt, scoresFor, shuffle, voteTotal } from "../lib/stats";
import type { Beer, Game, GameStatus, Player, Vote } from "../lib/types";
import { useGameData } from "../lib/useGameData";
import { useGameIdByCode } from "../lib/useGameIdByCode";

interface ViewProps {
  game: Game;
  players: Player[];
  beers: Beer[];
  votes: Vote[];
  act: (fn: () => Promise<unknown>) => Promise<void>;
  busy: boolean;
}

export function Tv() {
  const { code } = useParams();
  const userId = useUserId();
  const lookup = useGameIdByCode(code);
  const { game, players, beers, votes, loading, error } = useGameData(lookup.gameId);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [muted, setMutedState] = useState(isMuted());

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setActionError(null);
    try {
      await fn();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (game && game.host_user_id === userId) rememberHostedGame(game.code);
  }, [game, userId]);

  // Lyd og konfetti ved faseskifte
  const phase = game ? `${game.status}:${game.current_beer_id}` : null;
  const lastPhase = useRef<string | null>(null);
  useEffect(() => {
    if (!phase || !game) return;
    const prev = lastPhase.current;
    lastPhase.current = phase;
    if (prev === null || prev === phase) return;
    if (game.status === "reveal") {
      const s = scoresFor(votes.filter((v) => v.beer_id === game.current_beer_id));
      playJingle();
      celebrate(s && s.total >= 4 ? 1.4 : s && s.total < 2.5 ? 0.3 : 0.8);
    }
    if (game.status === "round") playPop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Finale-avsløringen spilles bare når spillet går over til «finished» mens TV-en er åpen,
  // ikke når siden lastes inn på nytt etter finalen.
  const status: GameStatus | null = game?.status ?? null;
  const [finale, setFinale] = useState({ status, animate: false });
  if (finale.status !== status) {
    setFinale({ status, animate: status === "finished" && finale.status !== null });
  }

  const playerCount = players.length;
  const lastCount = useRef<number | null>(null);
  useEffect(() => {
    if (loading) return;
    if (lastCount.current !== null && playerCount > lastCount.current) playPop();
    lastCount.current = playerCount;
  }, [playerCount, loading]);

  if (lookup.state === "missing") {
    return (
      <CenterScreen>
        <h2 className="text-4xl font-bold">Fant ikke spillet «{code}» 🤷</h2>
        <Link to="/" className="btn btn-gold">
          Til forsiden
        </Link>
      </CenterScreen>
    );
  }
  if (!game || loading) {
    return (
      <CenterScreen>
        <Spinner />
        <ErrorBox message={lookup.error ?? error} />
      </CenterScreen>
    );
  }
  if (game.host_user_id !== userId) {
    return (
      <CenterScreen>
        <div className="text-7xl">🔒</div>
        <h2 className="text-3xl font-bold">Bare verten kan styre TV-skjermen</h2>
        <p className="text-snow/70">Åpne den i nettleseren som laget spillet.</p>
        <Link to={`/j/${game.code}`} className="btn btn-gold">
          Bli med som spiller i stedet
        </Link>
      </CenterScreen>
    );
  }

  const props: ViewProps = { game, players, beers, votes, act, busy };

  return (
    <div className="relative z-10 flex min-h-dvh flex-col p-6 lg:p-10">
      <header className="mb-6 flex items-center justify-between gap-4">
        <Logo size="md" />
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-snow px-5 py-2 text-3xl font-bold tracking-[0.2em] text-night">
            {game.code}
          </div>
          <div className="text-xl text-snow/70">👥 {players.length}</div>
          <button
            className="btn btn-ghost px-3 py-2"
            title={muted ? "Slå på lyd" : "Slå av lyd"}
            onClick={() => {
              setMuted(!muted);
              setMutedState(!muted);
            }}
          >
            {muted ? "🔇" : "🔊"}
          </button>
          <button
            className="btn btn-ghost px-3 py-2"
            title="Fullskjerm"
            onClick={() =>
              document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
            }
          >
            ⛶
          </button>
        </div>
      </header>

      <ErrorBox message={actionError} />

      <main className="flex-1">
        {game.status === "lobby" && <LobbyView {...props} />}
        {game.status === "round" && <RoundView {...props} />}
        {game.status === "reveal" && <RevealView {...props} />}
        {game.status === "finished" && <FinaleView {...props} animate={finale.animate} />}
      </main>
    </div>
  );
}

// ---------------------------------------------------------------------------

function JoinPanel({ game, compact }: { game: Game; compact?: boolean }) {
  const url = `${location.origin}/j/${game.code}`;
  return (
    <div className={`card flex flex-col items-center text-center ${compact ? "gap-3 p-5" : "gap-5 p-8"}`}>
      <div className={`font-bold ${compact ? "text-xl" : "text-3xl"}`}>Bli med! 📱</div>
      <div className="rounded-3xl bg-white p-4">
        <QRCodeSVG value={url} size={compact ? 160 : 260} fgColor="#071f17" />
      </div>
      <div className="text-snow/70">{location.host}</div>
      <div className={`font-bold tracking-[0.25em] text-gold ${compact ? "text-5xl" : "text-7xl"}`}>{game.code}</div>
    </div>
  );
}

function LobbyView({ game, players, beers, votes, act, busy }: ViewProps) {
  const [spinning, setSpinning] = useState(false);
  const queue = beers.filter((b) => !b.tasted_at);
  const tasted = beers.filter((b) => b.tasted_at);
  const started = tasted.length > 0;
  const byId = (id: string | null) => players.find((p) => p.id === id);
  const beerCount = (p: Player) => beers.filter((b) => b.player_id === p.id).length;

  const kick = (p: Player) => {
    const nBeers = beerCount(p);
    const nVotes = votes.filter((v) => v.player_id === p.id).length;
    const details = [
      nBeers > 0 && `Ølene (${nBeers}) blir liggende, men som «Ukjent».`,
      nVotes > 0 && `Stemmene (${nVotes}) blir slettet.`,
    ]
      .filter(Boolean)
      .join("\n");
    if (confirm(`Kaste ut ${p.emoji} ${p.name}? 👋${details ? `\n\n${details}` : ""}`)) {
      act(() => removePlayer(p.id));
    }
  };

  const history = [...tasted].sort((a, b) => b.tasted_at!.localeCompare(a.tasted_at!));
  const HISTORY_MAX = 6;

  return (
    <div className="grid h-full grid-cols-[minmax(320px,1fr)_2fr] gap-8">
      <aside className="space-y-6">
        <JoinPanel game={game} compact={started} />
        <div className="card p-5">
          <div className="mb-3 text-xl font-bold">Gjengen ({players.length})</div>
          {players.length === 0 && <div className="text-snow/60">Venter på de første… ⏳</div>}
          <div className="flex flex-wrap gap-2">
            {players.map((p) => (
              <div key={p.id} className="group pop-in flex items-center gap-2 rounded-full bg-white/10 py-2 pl-4 pr-2 text-xl">
                <span className="text-2xl">{p.emoji}</span>
                <span className="font-semibold">{p.name}</span>
                {beerCount(p) > 0 && <span className="text-sm text-gold">🍺×{beerCount(p)}</span>}
                <button
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-base text-snow/40 transition hover:scale-110 hover:bg-berry hover:text-snow group-hover:text-snow/80"
                  title={`Fjern ${p.name}`}
                  aria-label={`Fjern ${p.name}`}
                  disabled={busy}
                  onClick={() => kick(p)}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      </aside>

      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-4xl font-bold">
            Ølkøen <span className="text-gold">({queue.length})</span>
          </h2>
          <div className="flex gap-3">
            <button
              className="btn btn-gold px-8 py-4 text-2xl"
              disabled={queue.length === 0 || busy}
              onClick={() => setSpinning(true)}
            >
              🎡 Snurr hjulet
            </button>
            {started && (
              <button
                className="btn btn-ghost px-6 py-4 text-xl"
                disabled={busy}
                onClick={() => confirm("Avslutte og vise finalen?") && act(() => finishGame(game.id))}
              >
                🏆 Finale
              </button>
            )}
          </div>
        </div>

        {queue.length === 0 ? (
          <div className="card p-10 text-center text-2xl text-snow/70">
            {started ? "Køen er tom! Legg inn flere øl, eller trykk 🏆 Finale." : "Ingen øl ennå – ta bilde av ølen dere har med! 📸"}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-4 xl:grid-cols-4">
            {queue.map((b) => (
              <div key={b.id} className="card group pop-in relative overflow-hidden">
                <button className="block w-full text-left" disabled={busy} onClick={() => act(() => startRound(game.id, b.id))}>
                  <div className="relative h-40 overflow-hidden">
                    <BeerImage beer={b} className="h-full w-full transition group-hover:scale-105" />
                    <div className="absolute inset-0 hidden items-center justify-center bg-black/50 text-2xl font-bold group-hover:flex">
                      ▶ Smak denne
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="truncate text-xl font-bold">{b.name}</div>
                    <div className="truncate text-snow/60">
                      fra <PlayerChip player={byId(b.player_id)} />
                    </div>
                  </div>
                </button>
                <button
                  className="absolute right-2 top-2 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/55 text-base opacity-60 backdrop-blur-sm transition group-hover:opacity-100 hover:scale-110 hover:border-berry hover:bg-berry"
                  title="Fjern fra køen"
                  onClick={() => confirm(`Fjerne «${b.name}» fra køen?`) && act(() => deleteBeer(b.id))}
                >
                  🗑️
                </button>
              </div>
            ))}
          </div>
        )}

        {history.length > 0 && (
          <div className="card p-5">
            <div className="mb-3 text-2xl font-bold">🍺 Smakt så langt ({history.length})</div>
            <ol className="space-y-2">
              {history.slice(0, HISTORY_MAX).map((beer) => (
                <li key={beer.id} className="flex items-center gap-3 text-xl">
                  <BeerImage beer={beer} className="h-10 w-10 shrink-0 rounded-lg" />
                  <span className="min-w-0 flex-1 truncate font-semibold">{beer.name}</span>
                  <span className="shrink-0 text-base text-snow/60">
                    <PlayerChip player={byId(beer.player_id)} />
                  </span>
                </li>
              ))}
            </ol>
            {history.length > HISTORY_MAX && (
              <div className="mt-3 text-center text-snow/50">+ {history.length - HISTORY_MAX} til</div>
            )}
          </div>
        )}
      </section>

      {spinning && (
        <SpinWheel
          beers={queue}
          onClose={() => setSpinning(false)}
          onPicked={(b) => {
            setSpinning(false);
            act(() => startRound(game.id, b.id));
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function BeerSpotlight({ beer, players, small }: { beer: Beer; players: Player[]; small?: boolean }) {
  return (
    <div className={`flex items-center gap-8 ${small ? "" : "flex-col text-center"}`}>
      <BeerImage
        beer={beer}
        className={`pop-in shrink-0 rounded-[2rem] border-4 border-snow shadow-2xl ${small ? "h-48 w-48" : "h-[42vh] w-[42vh]"}`}
      />
      <div className="space-y-2">
        <h2 className={`font-bold leading-tight ${small ? "text-5xl" : "text-6xl"}`}>{beer.name}</h2>
        <div className="text-2xl">
          <BeerMeta beer={beer} />
        </div>
        <div className="text-2xl text-snow/70">
          Tatt med av <PlayerChip player={players.find((p) => p.id === beer.player_id)} />
        </div>
      </div>
    </div>
  );
}

function RoundView({ game, players, beers, votes, act, busy }: ViewProps) {
  const beer = beers.find((b) => b.id === game.current_beer_id);
  if (!beer) return <Spinner />;
  const voted = new Set(votes.filter((v) => v.beer_id === beer.id).map((v) => v.player_id));
  const allVoted = players.length > 0 && voted.size >= players.length;

  return (
    <div className="flex flex-col items-center gap-8">
      <BeerSpotlight beer={beer} players={players} />

      <div className="flex flex-wrap justify-center gap-3">
        {players.map((p) => (
          <div
            key={p.id}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-xl transition ${
              voted.has(p.id) ? "pop-in bg-pine-light" : "bg-white/10 opacity-60"
            }`}
          >
            <span className="text-2xl">{p.emoji}</span>
            <span className="font-semibold">{p.name}</span>
            <span>{voted.has(p.id) ? "✅" : "🤔"}</span>
          </div>
        ))}
      </div>

      <div className="text-3xl font-bold">
        {voted.size} / {players.length} har stemt {allVoted && "🎉"}
      </div>

      <div className="flex gap-4">
        <button
          className={`btn btn-gold px-12 py-5 text-3xl ${allVoted ? "pulse-glow" : ""}`}
          disabled={busy}
          onClick={() => act(() => revealRound(game.id))}
        >
          Avslør! 🥁
        </button>
        <button
          className="btn btn-ghost px-6 text-xl"
          disabled={busy}
          onClick={() => confirm("Avbryte runden og legge ølet tilbake i køen?") && act(() => cancelRound(game.id, beer.id))}
        >
          Avbryt
        </button>
      </div>
    </div>
  );
}

function RevealView({ game, players, beers, votes, act, busy }: ViewProps) {
  const beer = beers.find((b) => b.id === game.current_beer_id);
  const beerVotes = votes.filter((v) => v.beer_id === game.current_beer_id);
  const scores = scoresFor(beerVotes);
  const noteCount = beerVotes.filter((v) => v.note?.trim()).length;
  const notes = useMemo(
    () => shuffle(beerVotes.filter((v) => v.note?.trim()).map((v) => v.note!.trim())).slice(0, 3),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game.current_beer_id, noteCount],
  );
  if (!beer) return <Spinner />;

  const verdict = !scores
    ? "Ingen stemte 😴"
    : scores.total >= 4.5
      ? "LEGENDARISK! 👑"
      : scores.total >= 4
        ? "Kjempegod! 🤩"
        : scores.total >= 3
          ? "Solid saker 👍"
          : scores.total >= 2
            ? "Tja… 😬"
            : "Rett i vasken 🚽";

  const sortedVotes = [...beerVotes].sort((a, b) => voteTotal(b) - voteTotal(a));

  return (
    <div className="grid grid-cols-[1fr_1.2fr] gap-10">
      <div className="space-y-8">
        <BeerSpotlight beer={beer} players={players} small />
        <div className="pop-in text-center">
          <div className="text-[9rem] font-bold leading-none text-gold drop-shadow-lg">{scores ? fmt(scores.total) : "–"}</div>
          <div className="text-4xl font-bold">{verdict}</div>
        </div>
        {notes.length > 0 && (
          <div className="space-y-3">
            {notes.map((n, i) => (
              <div
                key={i}
                className="pop-in rounded-2xl bg-snow p-4 text-2xl text-night shadow-lg"
                style={{ animationDelay: `${1 + i * 0.4}s`, transform: `rotate(${i % 2 ? 1.5 : -1.5}deg)` }}
              >
                «{n}»
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-8">
        {scores && (
          <div className="card p-8">
            <CategoryBars scores={scores} big />
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          {sortedVotes.map((v, i) => {
            const p = players.find((x) => x.id === v.player_id);
            return (
              <div
                key={v.id}
                className="pop-in flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xl"
                style={{ animationDelay: `${1.5 + i * 0.1}s` }}
              >
                <PlayerChip player={p} />
                <span className="font-bold text-gold">{fmt(voteTotal(v))}</span>
              </div>
            );
          })}
        </div>
        <button className="btn btn-green w-full py-5 text-3xl" disabled={busy} onClick={() => act(() => backToLobby(game.id))}>
          Videre til ølkøen ➡️
        </button>
      </div>
    </div>
  );
}

function FinaleView({ game, players, beers, votes, act, busy, animate }: ViewProps & { animate: boolean }) {
  const top = useMemo(() => computeStats(players, beers, votes).ranking.slice(0, 3), [players, beers, votes]);
  const [run, setRun] = useState({ key: 0, animate });
  const [done, setDone] = useState(!animate || top.length === 0);

  const replay = () => {
    stopSounds();
    setDone(false);
    setRun((r) => ({ key: r.key + 1, animate: true }));
  };
  const skip = () => {
    stopSounds();
    setDone(true);
    setRun((r) => ({ key: r.key + 1, animate: false }));
  };

  return (
    <div className="mx-auto max-w-7xl space-y-10 pb-20">
      <div className="text-center">
        <div className="text-7xl">🏆🎄🍺</div>
        <h2 className="text-6xl font-bold">Kveldens resultater</h2>
      </div>

      {top.length > 0 && (
        <>
          <PodiumReveal key={run.key} top={top} players={players} animate={run.animate} onDone={() => setDone(true)} />
          <div className="relative z-30 flex justify-center">
            {done ? (
              <button className="btn btn-ghost px-4 py-2 text-base" onClick={replay}>
                🔁 Spill av igjen
              </button>
            ) : (
              <button className="btn btn-ghost px-4 py-2 text-base" onClick={skip}>
                ⏭ Hopp over
              </button>
            )}
          </div>
        </>
      )}

      {done && (
        <div className="fade-up space-y-10">
          <StatsView players={players} beers={beers} votes={votes} big />
          <div className="text-center">
            <button className="btn btn-ghost" disabled={busy} onClick={() => act(() => backToLobby(game.id))}>
              ↩️ Gjenåpne spillet
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
