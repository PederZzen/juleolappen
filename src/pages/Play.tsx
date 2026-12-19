import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useUserId } from "../App";
import { BeerForm } from "../components/BeerForm";
import { revealPlan } from "../components/PodiumReveal";
import { CategoryBars, RatingInput, ScoreBadge } from "../components/Rating";
import { StatsView } from "../components/StatsView";
import { BeerImage, BeerMeta, CenterScreen, ErrorBox, Logo, PlayerChip, Spinner } from "../components/ui";
import { getProfile, joinGame, rememberProfile, submitVote, updatePlayer } from "../lib/game";
import { celebrate, vibrate } from "../lib/fx";
import { computeStats, fmt, scoresFor, voteTotal } from "../lib/stats";
import { AVATARS, CATEGORIES, type Beer, type CategoryKey, type Game, type Player, type Vote } from "../lib/types";
import { useGameData } from "../lib/useGameData";
import { useGameIdByCode } from "../lib/useGameIdByCode";

type Tab = "now" | "beers" | "stats";

export function Play() {
  const { code } = useParams();
  const userId = useUserId();
  const lookup = useGameIdByCode(code);
  const data = useGameData(lookup.gameId);

  if (lookup.state === "missing") {
    return (
      <CenterScreen>
        <div className="text-7xl">🤷</div>
        <h2 className="text-3xl font-bold">Fant ikke spillet «{code}»</h2>
        <Link to="/" className="btn btn-gold">
          Tilbake
        </Link>
      </CenterScreen>
    );
  }
  if (lookup.state === "error") {
    return (
      <CenterScreen>
        <ErrorBox message={lookup.error} />
      </CenterScreen>
    );
  }
  if (!data.game || data.loading) {
    return (
      <CenterScreen>
        <Spinner />
      </CenterScreen>
    );
  }

  const me = data.players.find((p) => p.user_id === userId);
  if (!me) return <JoinForm game={data.game} onJoined={data.reload} />;

  return <PlayerApp game={data.game} me={me} players={data.players} beers={data.beers} votes={data.votes} />;
}

// ---------------------------------------------------------------------------

function JoinForm({ game, onJoined, me }: { game: Game; onJoined: () => void; me?: Player }) {
  const saved = getProfile();
  const [name, setName] = useState(me?.name ?? saved?.name ?? "");
  const [emoji, setEmoji] = useState(me?.emoji ?? saved?.emoji ?? AVATARS[Math.floor(Math.random() * AVATARS.length)]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (me) await updatePlayer(me.id, { name: name.trim(), emoji });
      else await joinGame(game.id, name, emoji);
      rememberProfile(name.trim(), emoji);
      vibrate([30, 40, 30]);
      if (!me) celebrate(0.6);
      onJoined();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  };

  return (
    <div className="relative z-10 mx-auto flex min-h-dvh max-w-md flex-col gap-6 p-6 pt-10">
      {!me && (
        <div className="text-center">
          <Logo size="sm" />
          <div className="mt-2 text-snow/70">
            Spill <b className="text-gold">{game.code}</b>
          </div>
        </div>
      )}
      <form onSubmit={submit} className="space-y-6">
        <div className="text-center">
          <div className="pop-in mx-auto mb-2 flex h-28 w-28 items-center justify-center rounded-full bg-snow/15 text-7xl" key={emoji}>
            {emoji}
          </div>
        </div>
        <label className="block">
          <span className="mb-1 block text-lg font-semibold">Hva heter du?</span>
          <input
            className="input text-center text-2xl font-bold"
            value={name}
            maxLength={24}
            autoFocus={!me}
            placeholder="Kallenavn"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div>
          <div className="mb-2 text-lg font-semibold">Velg figur</div>
          <div className="grid grid-cols-5 gap-2">
            {AVATARS.map((a) => (
              <button
                type="button"
                key={a}
                onClick={() => setEmoji(a)}
                className={`aspect-square rounded-2xl text-3xl transition ${
                  emoji === a ? "scale-110 bg-gold shadow-[0_4px_0_var(--color-gold-dark)]" : "bg-white/10"
                }`}
              >
                {a}
              </button>
            ))}
          </div>
        </div>
        <ErrorBox message={error} />
        <button className="btn w-full text-2xl" disabled={!name.trim() || busy}>
          {busy ? "…" : me ? "Lagre" : "Jeg er klar! 🍻"}
        </button>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------------

interface AppProps {
  game: Game;
  me: Player;
  players: Player[];
  beers: Beer[];
  votes: Vote[];
}

function PlayerApp({ game, me, players, beers, votes }: AppProps) {
  const [tab, setTab] = useState<Tab>("now");
  const [editing, setEditing] = useState<Beer | "new" | null>(null);
  const [editProfile, setEditProfile] = useState(false);
  const lastPhase = useRef(`${game.status}:${game.current_beer_id}`);

  // Når finalen starter mens man er inne, holdes resultatene skjult til TV-en har avslørt vinneren.
  const rankedCount = useMemo(() => computeStats(players, beers, votes).ranking.length, [players, beers, votes]);
  const [seenStatus, setSeenStatus] = useState(game.status);
  const [suspense, setSuspense] = useState(false);
  if (seenStatus !== game.status) {
    setSeenStatus(game.status);
    setSuspense(game.status === "finished" && rankedCount > 0);
  }
  useEffect(() => {
    if (!suspense) return;
    const t = setTimeout(() => {
      setSuspense(false);
      vibrate([80, 60, 80, 60, 300]);
      celebrate(0.8);
    }, revealPlan(rankedCount).done);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suspense]);
  const resultsOpen = game.status === "finished" && !suspense;

  useEffect(() => {
    const phase = `${game.status}:${game.current_beer_id}`;
    if (phase === lastPhase.current) return;
    lastPhase.current = phase;
    if (game.status !== "lobby") {
      setTab("now");
      vibrate(game.status === "round" ? [80, 60, 80] : 40);
    }
  }, [game.status, game.current_beer_id]);

  if (editProfile) {
    return <JoinForm game={game} me={me} onJoined={() => setEditProfile(false)} />;
  }

  return (
    <div className="relative z-10 mx-auto flex min-h-dvh max-w-md flex-col">
      <header className="flex items-center justify-between px-4 pt-4">
        <div className="text-sm text-snow/60">
          Spill <b className="text-gold">{game.code}</b>
        </div>
        <button className="rounded-full bg-white/10 px-3 py-1" onClick={() => setEditProfile(true)}>
          <PlayerChip player={me} />
        </button>
      </header>

      <main className="flex-1 space-y-5 p-4 pb-28">
        {tab === "now" && (
          <NowTab game={game} me={me} players={players} beers={beers} votes={votes} suspense={suspense} onAdd={() => setEditing("new")} />
        )}
        {tab === "beers" && (
          <BeersTab me={me} players={players} beers={beers} onAdd={() => setEditing("new")} onEdit={setEditing} />
        )}
        {tab === "stats" &&
          (resultsOpen ? (
            <StatsView players={players} beers={beers} votes={votes} />
          ) : (
            <StatsLocked beers={beers} />
          ))}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-white/10 bg-night/95 pb-safe backdrop-blur">
        <div className="mx-auto grid max-w-md grid-cols-3 px-2 pt-2">
          {(
            [
              ["now", game.status === "round" ? "🗳️" : "🎯", game.status === "round" ? "Stem!" : "Nå"],
              ["beers", "🍺", "Ølene"],
              ["stats", "📊", "Stats"],
            ] as [Tab, string, string][]
          ).map(([key, icon, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex flex-col items-center rounded-2xl py-1 font-semibold transition ${
                tab === key ? "bg-white/15 text-gold" : "text-snow/70"
              } ${key === "now" && game.status === "round" && tab !== "now" ? "animate-pulse text-berry" : ""}`}
            >
              <span className="text-2xl">{icon}</span>
              <span className="text-sm">{label}</span>
            </button>
          ))}
        </div>
      </nav>

      {editing && (
        <BeerForm
          gameId={game.id}
          playerId={me.id}
          beer={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function NowTab({ game, me, players, beers, votes, suspense, onAdd }: AppProps & { suspense: boolean; onAdd: () => void }) {
  const beer = beers.find((b) => b.id === game.current_beer_id);
  const myBeers = beers.filter((b) => b.player_id === me.id);

  if (game.status === "finished" && suspense) {
    return (
      <div className="card p-8 text-center">
        <div className="wobble text-8xl">🥁</div>
        <h2 className="mt-4 text-3xl font-bold">📺 Se på TV-en!</h2>
        <p className="mt-2 animate-pulse text-lg text-snow/80">Vinneren avsløres nå…</p>
      </div>
    );
  }

  if (game.status === "finished") {
    return (
      <>
        <div className="card p-5 text-center">
          <div className="text-6xl">🏆</div>
          <h2 className="text-3xl font-bold">Finale!</h2>
          <p className="text-snow/70">Se på TV-en – her er resultatene:</p>
        </div>
        <StatsView players={players} beers={beers} votes={votes} />
      </>
    );
  }

  if (game.status === "round" && beer) {
    const myVote = votes.find((v) => v.beer_id === beer.id && v.player_id === me.id);
    return (
      <>
        <BeerHero beer={beer} players={players} />
        <VoteForm key={beer.id} game={game} beer={beer} me={me} existing={myVote} />
      </>
    );
  }

  if (game.status === "reveal" && beer) {
    const beerVotes = votes.filter((v) => v.beer_id === beer.id);
    const scores = scoresFor(beerVotes);
    const myVote = beerVotes.find((v) => v.player_id === me.id);
    return (
      <>
        <BeerHero beer={beer} players={players} />
        <div className="card space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold">Resultat 🎉</h3>
            {scores && <ScoreBadge value={scores.total} className="text-xl" />}
          </div>
          {scores ? <CategoryBars scores={scores} /> : <div>Ingen stemte 😴</div>}
          {myVote && scores && (
            <div className="rounded-2xl bg-white/10 p-3 text-center">
              Du ga <b>{fmt(voteTotal(myVote))}</b> –{" "}
              {voteTotal(myVote) > scores.total + 0.3
                ? "snillere enn gjengen 😇"
                : voteTotal(myVote) < scores.total - 0.3
                  ? "strengere enn gjengen 😈"
                  : "helt i takt med gjengen 🤝"}
            </div>
          )}
        </div>
      </>
    );
  }

  const queued = beers.filter((b) => !b.tasted_at).length;
  return (
    <>
      <div className="card p-6 text-center">
        <div className="wobble text-7xl">🍺</div>
        <h2 className="mt-3 text-2xl font-bold">Venter på neste øl…</h2>
        <p className="text-snow/70">
          Verten velger fra ølkøen ({queued} {queued === 1 ? "øl" : "øl"} igjen). Følg med på TV-en!
        </p>
      </div>
      <div className="card space-y-3 p-5">
        <div className="text-lg font-semibold">
          {myBeers.length === 0
            ? "Du har ikke registrert noen øl ennå 👀"
            : `Du har tatt med ${myBeers.length} øl 💪`}
        </div>
        <button className="btn btn-gold w-full" onClick={onAdd}>
          ➕ Legg til øl
        </button>
      </div>
      <div className="text-center text-sm text-snow/50">{players.length} spillere er med</div>
    </>
  );
}

function BeerHero({ beer, players }: { beer: Beer; players: Player[] }) {
  return (
    <div className="card pop-in overflow-hidden">
      <BeerImage beer={beer} className="h-56 w-full" />
      <div className="space-y-1 p-4">
        <h2 className="text-3xl font-bold leading-tight">{beer.name}</h2>
        <BeerMeta beer={beer} />
        <div className="text-sm text-snow/60">
          Tatt med av <PlayerChip player={players.find((p) => p.id === beer.player_id)} />
        </div>
      </div>
    </div>
  );
}

function VoteForm({ game, beer, me, existing }: { game: Game; beer: Beer; me: Player; existing?: Vote }) {
  const [values, setValues] = useState<Record<CategoryKey, number>>({
    taste: existing?.taste ?? 0,
    look: existing?.look ?? 0,
    smell: existing?.smell ?? 0,
    christmas: existing?.christmas ?? 0,
  });
  const [note, setNote] = useState(existing?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const snapshot = (v: Record<CategoryKey, number>, n: string) => JSON.stringify([v, n.trim()]);
  const [saved, setSaved] = useState<string | null>(existing ? snapshot(values, note) : null);
  const complete = CATEGORIES.every((c) => values[c.key] > 0);
  const dirty = saved !== snapshot(values, note);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await submitVote(game.id, beer.id, me.id, { ...values, note: note.trim() || null });
      setSaved(snapshot(values, note));
      vibrate([20, 30, 20]);
      if (!saved) celebrate(0.35);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const total = useMemo(
    () => (complete ? (values.taste + values.look + values.smell + values.christmas) / 4 : null),
    [complete, values],
  );

  return (
    <div className="space-y-3">
      {CATEGORIES.map((c) => (
        <RatingInput key={c.key} category={c} value={values[c.key]} onChange={(v) => setValues((s) => ({ ...s, [c.key]: v }))} />
      ))}
      <label className="card block p-4">
        <span className="mb-2 block text-lg font-bold">📝 Notater</span>
        <textarea
          className="input min-h-24 resize-none"
          maxLength={500}
          placeholder="Smaker som pepperkaker og gamle minner…"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <ErrorBox message={error} />
      {saved && !dirty ? (
        <div className="pop-in rounded-2xl bg-pine-light p-4 text-center font-semibold">
          ✅ Stemme sendt! Du kan endre helt til verten avslører.
        </div>
      ) : (
        <button className="btn w-full text-2xl" disabled={!complete || busy} onClick={submit}>
          {busy ? "Sender…" : saved ? "Oppdater stemme 🔁" : `Send stemme 🍻${total ? ` (${fmt(total)})` : ""}`}
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function StatsLocked({ beers }: { beers: Beer[] }) {
  const tasted = beers.filter((b) => b.tasted_at).length;
  const left = beers.length - tasted;
  return (
    <div className="card p-8 text-center">
      <div className="wobble text-7xl">🔒</div>
      <h2 className="mt-3 text-2xl font-bold">Låses opp i finalen</h2>
      <p className="mt-1 text-snow/70">Ingen snikkikking på hvem som leder! 🙈</p>
      <p className="mt-4 text-lg font-semibold">
        {tasted} øl smakt · {left} igjen i køen 🤫
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------

function BeersTab({
  me,
  players,
  beers,
  onAdd,
  onEdit,
}: Omit<AppProps, "game" | "votes"> & { onAdd: () => void; onEdit: (b: Beer) => void }) {
  const mine = beers.filter((b) => b.player_id === me.id);
  const queue = beers.filter((b) => !b.tasted_at);
  const tasted = beers
    .filter((b) => b.tasted_at)
    .sort((a, b) => b.tasted_at!.localeCompare(a.tasted_at!));
  const byId = (id: string | null) => players.find((p) => p.id === id);

  return (
    <>
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">Mine øl</h2>
          <button className="btn btn-gold px-4 py-2 text-base" onClick={onAdd}>
            ➕ Legg til
          </button>
        </div>
        {mine.length === 0 && <div className="card p-4 text-snow/70">Ta bilde av ølene du har med deg 📸</div>}
        {mine.map((b) => (
          <button key={b.id} className="card flex w-full items-center gap-3 p-3 text-left" onClick={() => onEdit(b)}>
            <BeerImage beer={b} className="h-16 w-16 shrink-0 rounded-2xl" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-lg font-bold">{b.name}</div>
              <div className="truncate text-sm">
                <BeerMeta beer={b} />
              </div>
            </div>
            <span className="text-sm text-snow/60">{b.tasted_at ? "✅ Smakt" : "⏳ I kø"}</span>
          </button>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-bold">Ølkøen ({queue.length})</h2>
        {queue.length === 0 && <div className="text-snow/60">Køen er tom – legg til noe godt! 🍺</div>}
        <div className="grid grid-cols-2 gap-3">
          {queue.map((b) => {
            const isMine = b.player_id === me.id;
            const content = (
              <>
                <div className="relative">
                  <BeerImage beer={b} className="h-28 w-full" />
                  {isMine && (
                    <span className="absolute left-2 top-2 rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-night shadow">
                      ⭐ Din
                    </span>
                  )}
                </div>
                <div className="p-2">
                  <div className="truncate font-bold">{b.name}</div>
                  <div className="truncate text-xs text-snow/60">
                    {isMine ? "fra deg" : <>fra <PlayerChip player={byId(b.player_id)} /></>}
                  </div>
                </div>
              </>
            );
            return isMine ? (
              <button key={b.id} className="card overflow-hidden border-gold! text-left" onClick={() => onEdit(b)}>
                {content}
              </button>
            ) : (
              <div key={b.id} className="card overflow-hidden">
                {content}
              </div>
            );
          })}
        </div>
      </section>

      {tasted.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-2xl font-bold">Smakt så langt</h2>
          {tasted.map((beer) => (
            <div key={beer.id} className="card flex items-center gap-3 p-3">
              <BeerImage beer={beer} className="h-12 w-12 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-bold">{beer.name}</div>
                <div className="truncate text-xs text-snow/60">
                  fra <PlayerChip player={byId(beer.player_id)} />
                </div>
              </div>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
