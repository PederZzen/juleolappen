import { useMemo, type ReactNode } from "react";
import type { Beer, Player, Vote } from "../lib/types";
import { computeStats, fmt, type RankedBeer } from "../lib/stats";
import { BeerImage, PlayerChip } from "./ui";
import { ScoreBadge } from "./Rating";

interface Props {
  players: Player[];
  beers: Beer[];
  votes: Vote[];
  big?: boolean;
  podium?: boolean;
}

function Award({ icon, title, children, big }: { icon: string; title: string; children: ReactNode; big?: boolean }) {
  return (
    <div className="card pop-in flex items-start gap-3 p-4">
      <div className={big ? "text-5xl" : "text-3xl"}>{icon}</div>
      <div className="min-w-0">
        <div className={`font-semibold uppercase tracking-wide text-gold ${big ? "text-base" : "text-xs"}`}>{title}</div>
        <div className={big ? "text-2xl" : "text-lg"}>{children}</div>
      </div>
    </div>
  );
}

function Podium({ top, players }: { top: RankedBeer[]; players: Player[] }) {
  const order = [top[1], top[0], top[2]];
  const heights = ["h-40", "h-56", "h-28"];
  const medals = ["🥈", "🥇", "🥉"];
  return (
    <div className="flex items-end justify-center gap-4">
      {order.map((r, i) =>
        r ? (
          <div key={r.beer.id} className="flex w-56 flex-col items-center" style={{ animationDelay: `${[1, 2, 0][i]}s` }}>
            <BeerImage beer={r.beer} className="pop-in mb-3 h-32 w-32 rounded-3xl border-4 border-snow shadow-xl" />
            <div className="text-center text-2xl font-bold leading-tight">{r.beer.name}</div>
            <div className="mb-2 text-snow/70">
              <PlayerChip player={players.find((p) => p.id === r.beer.player_id)} />
            </div>
            <div
              className={`rise flex w-full flex-col items-center justify-start rounded-t-3xl pt-3 ${heights[i]} ${
                i === 1 ? "bg-gold text-[#3b2400]" : i === 0 ? "bg-snow/80 text-night" : "bg-[#cd7f32] text-night"
              }`}
              style={{ animationDelay: `${[0.4, 0.8, 0][i]}s` }}
            >
              <div className="text-5xl">{medals[i]}</div>
              <div className="text-3xl font-bold">{fmt(r.scores.total)}</div>
            </div>
          </div>
        ) : (
          <div key={i} className="w-56" />
        ),
      )}
    </div>
  );
}

export function StatsView({ players, beers, votes, big = false, podium = false }: Props) {
  const stats = useMemo(() => computeStats(players, beers, votes), [players, beers, votes]);
  const byId = (id: string | null) => players.find((p) => p.id === id);

  if (!stats.ranking.length) {
    return <div className="card p-6 text-center text-lg text-snow/70">Ingen stemmer ennå – skål og sett i gang! 🍻</div>;
  }

  const last = stats.ranking.length >= 4 ? stats.ranking[stats.ranking.length - 1] : null;

  return (
    <div className={big ? "space-y-10" : "space-y-6"}>
      {podium && stats.ranking.length >= 1 && <Podium top={stats.ranking.slice(0, 3)} players={players} />}

      <section>
        <h3 className={`mb-3 font-bold ${big ? "text-3xl" : "text-xl"}`}>🏅 Utmerkelser</h3>
        <div className={`grid gap-3 ${big ? "grid-cols-3" : "grid-cols-1"}`}>
          {stats.categoryWinners.map((w) => (
            <Award key={w.key} big={big} icon={w.icon} title={`Best på ${w.label.toLowerCase()}`}>
              <b>{w.beer.name}</b> <span className="text-snow/60">({fmt(w.value)})</span>
            </Award>
          ))}
          {last && (
            <Award big={big} icon="🚽" title="Rett i vasken">
              <b>{last.beer.name}</b> <span className="text-snow/60">({fmt(last.scores.total)})</span>
            </Award>
          )}
          {stats.controversial && (
            <Award big={big} icon="🌶️" title="Mest omstridt">
              <b>{stats.controversial.beer.name}</b>{" "}
              <span className="text-snow/60">(sprik {fmt(stats.controversial.spread)})</span>
            </Award>
          )}
          {stats.unanimous && (
            <Award big={big} icon="🤝" title="Mest enige om">
              <b>{stats.unanimous.beer.name}</b>
            </Award>
          )}
          {stats.bestPicker && (
            <Award big={big} icon="🛒" title="Beste ølvelger">
              <PlayerChip player={stats.bestPicker.player} />{" "}
              <span className="text-snow/60">(snitt {fmt(stats.bestPicker.value)})</span>
            </Award>
          )}
          {stats.kindest && (
            <Award big={big} icon="😇" title="Snilleste dommer">
              <PlayerChip player={stats.kindest.player} />{" "}
              <span className="text-snow/60">(gir {fmt(stats.kindest.value)})</span>
            </Award>
          )}
          {stats.strictest && (
            <Award big={big} icon="😈" title="Strengeste dommer">
              <PlayerChip player={stats.strictest.player} />{" "}
              <span className="text-snow/60">(gir {fmt(stats.strictest.value)})</span>
            </Award>
          )}
          {stats.soulmates && (
            <Award big={big} icon="💞" title="Sjelevenner">
              <PlayerChip player={stats.soulmates.a} /> & <PlayerChip player={stats.soulmates.b} />
            </Award>
          )}
          {stats.enemies && (
            <Award big={big} icon="⚔️" title="Erkefiender">
              <PlayerChip player={stats.enemies.a} /> vs <PlayerChip player={stats.enemies.b} />
            </Award>
          )}
          {stats.advocate && (
            <Award big={big} icon="⚖️" title="Forsvarsadvokaten">
              <PlayerChip player={stats.advocate.player} />{" "}
              <span className="text-snow/60">({stats.advocate.detail})</span>
            </Award>
          )}
          {stats.chatterbox && (
            <Award big={big} icon="✍️" title="Kveldens poet">
              <PlayerChip player={stats.chatterbox.player} />{" "}
              <span className="text-snow/60">({stats.chatterbox.value} notater)</span>
            </Award>
          )}
          {stats.totals.strongest && (
            <Award big={big} icon="💪" title="Sterkeste øl">
              <b>{stats.totals.strongest.name}</b>{" "}
              <span className="text-snow/60">({fmt(stats.totals.strongest.abv)} %)</span>
            </Award>
          )}
          <Award big={big} icon="📊" title="Kvelden i tall">
            {stats.totals.tasted} øl · {stats.totals.votes} stemmer
            {stats.totals.avgAbv != null && ` · snitt ${fmt(stats.totals.avgAbv)} %`}
          </Award>
        </div>
      </section>

      <section>
        <h3 className={`mb-3 font-bold ${big ? "text-3xl" : "text-xl"}`}>🍺 Rangering</h3>
        <ol className="space-y-2">
          {stats.ranking.map((r, i) => (
            <li key={r.beer.id} className="card flex items-center gap-3 p-3">
              <div className={`w-8 text-center font-bold ${big ? "text-3xl" : "text-xl"}`}>{i + 1}</div>
              <BeerImage beer={r.beer} className={`${big ? "h-16 w-16" : "h-12 w-12"} shrink-0 rounded-xl`} />
              <div className="min-w-0 flex-1">
                <div className={`truncate font-bold ${big ? "text-2xl" : ""}`}>{r.beer.name}</div>
                <div className="truncate text-sm text-snow/60">
                  fra <PlayerChip player={byId(r.beer.player_id)} /> · {r.scores.count} stemmer
                </div>
              </div>
              <ScoreBadge value={r.scores.total} className={big ? "text-2xl" : ""} />
            </li>
          ))}
        </ol>
      </section>

      {stats.notes.length > 0 && (
        <section>
          <h3 className={`mb-3 font-bold ${big ? "text-3xl" : "text-xl"}`}>📝 Notatveggen</h3>
          <div className={`grid gap-3 ${big ? "grid-cols-3" : "grid-cols-1"}`}>
            {stats.notes.map((n, i) => (
              <figure
                key={i}
                className="rounded-2xl bg-snow p-4 text-night shadow-lg"
                style={{ transform: `rotate(${((i * 37) % 7) - 3}deg)` }}
              >
                <blockquote className={big ? "text-xl" : ""}>«{n.note}»</blockquote>
                <figcaption className="mt-2 text-sm text-night/60">– om {n.beer.name}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
