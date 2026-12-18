import type { Beer, CategoryKey, Player, Vote } from "./types";
import { CATEGORIES } from "./types";

export interface Scores {
  taste: number;
  look: number;
  smell: number;
  christmas: number;
  total: number;
  count: number;
}

export const voteTotal = (v: Pick<Vote, CategoryKey>) => (v.taste + v.look + v.smell + v.christmas) / 4;

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function scoresFor(votes: Vote[]): Scores | null {
  if (!votes.length) return null;
  return {
    taste: avg(votes.map((v) => v.taste)),
    look: avg(votes.map((v) => v.look)),
    smell: avg(votes.map((v) => v.smell)),
    christmas: avg(votes.map((v) => v.christmas)),
    total: avg(votes.map(voteTotal)),
    count: votes.length,
  };
}

export const fmt = (n: number | null | undefined, digits = 1) =>
  n == null || Number.isNaN(n) ? "–" : n.toFixed(digits).replace(".", ",");

export interface RankedBeer {
  beer: Beer;
  scores: Scores;
}

export interface PlayerAward {
  player: Player;
  value: number;
  detail?: string;
}

export interface Stats {
  ranking: RankedBeer[];
  categoryWinners: { key: CategoryKey; label: string; icon: string; beer: Beer; value: number }[];
  controversial: { beer: Beer; spread: number } | null;
  unanimous: { beer: Beer; spread: number } | null;
  kindest: PlayerAward | null;
  strictest: PlayerAward | null;
  bestPicker: PlayerAward | null;
  advocate: PlayerAward | null;
  soulmates: { a: Player; b: Player; diff: number; common: number } | null;
  enemies: { a: Player; b: Player; diff: number; common: number } | null;
  chatterbox: PlayerAward | null;
  totals: { tasted: number; votes: number; avgAbv: number | null; strongest: Beer | null };
  notes: { beer: Beer; player: Player | undefined; note: string }[];
}

function stdDev(xs: number[]) {
  const m = avg(xs);
  return Math.sqrt(avg(xs.map((x) => (x - m) ** 2)));
}

export function computeStats(players: Player[], beers: Beer[], votes: Vote[]): Stats {
  const playerById = new Map(players.map((p) => [p.id, p]));
  const votesByBeer = new Map<string, Vote[]>();
  for (const v of votes) {
    const list = votesByBeer.get(v.beer_id) ?? [];
    list.push(v);
    votesByBeer.set(v.beer_id, list);
  }

  const ranking: RankedBeer[] = beers
    .map((beer) => ({ beer, scores: scoresFor(votesByBeer.get(beer.id) ?? []) }))
    .filter((r): r is RankedBeer => r.scores !== null)
    .sort((a, b) => b.scores.total - a.scores.total || b.scores.count - a.scores.count);

  const categoryWinners = ranking.length
    ? CATEGORIES.map((c) => {
        const best = [...ranking].sort((a, b) => b.scores[c.key] - a.scores[c.key])[0];
        return { key: c.key, label: c.label, icon: c.icon, beer: best.beer, value: best.scores[c.key] };
      })
    : [];

  const spreads = ranking
    .filter((r) => r.scores.count >= 2)
    .map((r) => ({ beer: r.beer, spread: stdDev((votesByBeer.get(r.beer.id) ?? []).map(voteTotal)) }))
    .sort((a, b) => b.spread - a.spread);
  const controversial = spreads[0] && spreads[0].spread > 0 ? spreads[0] : null;
  const unanimous = spreads.length >= 2 ? spreads[spreads.length - 1] : null;

  // Dommere
  const judges = players
    .map((player) => {
      const own = votes.filter((v) => v.player_id === player.id);
      return { player, value: avg(own.map(voteTotal)), count: own.length };
    })
    .filter((j) => j.count >= 2)
    .sort((a, b) => b.value - a.value);
  const kindest = judges.length >= 2 ? { ...judges[0], detail: `${judges[0].count} stemmer` } : null;
  const strictest =
    judges.length >= 2
      ? { ...judges[judges.length - 1], detail: `${judges[judges.length - 1].count} stemmer` }
      : null;

  // Beste ølvelger
  const pickers = players
    .map((player) => {
      const own = ranking.filter((r) => r.beer.player_id === player.id);
      return { player, value: avg(own.map((r) => r.scores.total)), n: own.length };
    })
    .filter((p) => p.n > 0)
    .sort((a, b) => b.value - a.value);
  const bestPicker =
    pickers.length >= 2 ? { player: pickers[0].player, value: pickers[0].value, detail: `${pickers[0].n} øl` } : null;

  // Forsvarstale-indeks: hvor mye bedre du stemmer på egne øl enn de andre gjør
  const advocates = players
    .map((player) => {
      const diffs: number[] = [];
      for (const beer of beers.filter((b) => b.player_id === player.id)) {
        const bv = votesByBeer.get(beer.id) ?? [];
        const mine = bv.find((v) => v.player_id === player.id);
        const others = bv.filter((v) => v.player_id !== player.id);
        if (mine && others.length) diffs.push(voteTotal(mine) - avg(others.map(voteTotal)));
      }
      return { player, value: avg(diffs), n: diffs.length };
    })
    .filter((a) => a.n > 0)
    .sort((a, b) => b.value - a.value);
  const advocate =
    advocates[0] && advocates[0].value > 0.25
      ? { player: advocates[0].player, value: advocates[0].value, detail: `+${fmt(advocates[0].value)} på egne øl` }
      : null;

  // Sjelevenner og erkefiender
  const pairs: { a: Player; b: Player; diff: number; common: number }[] = [];
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const diffs: number[] = [];
      for (const [, bv] of votesByBeer) {
        const va = bv.find((v) => v.player_id === a.id);
        const vb = bv.find((v) => v.player_id === b.id);
        if (va && vb) diffs.push(Math.abs(voteTotal(va) - voteTotal(vb)));
      }
      if (diffs.length >= 2) pairs.push({ a, b, diff: avg(diffs), common: diffs.length });
    }
  }
  pairs.sort((x, y) => x.diff - y.diff);
  const soulmates = pairs[0] ?? null;
  const enemies = pairs.length >= 2 ? pairs[pairs.length - 1] : null;

  // Notater
  const noted = votes.filter((v) => v.note && v.note.trim());
  const beerById = new Map(beers.map((b) => [b.id, b]));
  const notes = noted
    .map((v) => ({ beer: beerById.get(v.beer_id)!, player: playerById.get(v.player_id), note: v.note!.trim() }))
    .filter((n) => n.beer);

  const chatterCounts = players
    .map((player) => ({ player, value: noted.filter((v) => v.player_id === player.id).length }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);
  const chatterbox = chatterCounts[0] && chatterCounts[0].value >= 2 ? { ...chatterCounts[0], detail: "notater" } : null;

  const tastedBeers = ranking.map((r) => r.beer);
  const withAbv = tastedBeers.filter((b) => b.abv != null);
  const strongest = withAbv.length ? [...withAbv].sort((a, b) => (b.abv ?? 0) - (a.abv ?? 0))[0] : null;

  return {
    ranking,
    categoryWinners,
    controversial,
    unanimous,
    kindest,
    strictest,
    bestPicker,
    advocate,
    soulmates,
    enemies: enemies && soulmates && enemies.diff > soulmates.diff ? enemies : null,
    chatterbox,
    totals: {
      tasted: ranking.length,
      votes: votes.length,
      avgAbv: withAbv.length ? avg(withAbv.map((b) => b.abv ?? 0)) : null,
      strongest,
    },
    notes,
  };
}

export function shuffle<T>(xs: T[]): T[] {
  const copy = [...xs];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
