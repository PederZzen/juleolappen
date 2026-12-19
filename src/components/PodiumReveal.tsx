import { useEffect, useRef, useState, type ReactNode } from "react";
import { goldShower, medalConfetti, playDrumroll, playTada, playWinner } from "../lib/fx";
import { fmt, type RankedBeer } from "../lib/stats";
import type { Player } from "../lib/types";
import { BeerImage, PlayerChip } from "./ui";

/**
 * Tidsplan (ms) for avsløringen: 🥉 → 🥈 → trommevirvel → 🥇.
 * Plasser som mangler (færre enn 3 øl) hoppes over.
 * Brukes også av mobilen, så den vet hvor lenge den skal holde på spenningen.
 */
export function revealPlan(count: number) {
  let t = 2800;
  let bronze = -1;
  let silver = -1;
  if (count >= 3) {
    bronze = t;
    t += 3800;
  }
  if (count >= 2) {
    silver = t;
    t += 3200;
  }
  const suspense = t;
  const gold = t + 3800;
  return { bronze, silver, suspense, gold, done: gold + 3200 };
}

type Flags = { bronze: boolean; silver: boolean; suspense: boolean; gold: boolean; done: boolean };
const NONE: Flags = { bronze: false, silver: false, suspense: false, gold: false, done: false };
const ALL: Flags = { bronze: true, silver: true, suspense: false, gold: true, done: true };

const PLACES = [
  { medal: "🥇", height: "h-56", block: "bg-gold text-[#3b2400]" },
  { medal: "🥈", height: "h-40", block: "bg-snow/80 text-night" },
  { medal: "🥉", height: "h-28", block: "bg-[#cd7f32] text-night" },
];

function CountUp({ value, duration = 1500 }: { value: number; duration?: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setShown(value * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{fmt(shown)}</>;
}

interface Props {
  top: RankedBeer[];
  players: Player[];
  /** false = vis sluttresultatet med en gang (f.eks. ved innlasting eller «Hopp over») */
  animate: boolean;
  onDone?: () => void;
}

export function PodiumReveal({ top, players, animate, onDone }: Props) {
  const [f, setF] = useState<Flags>(animate ? NONE : ALL);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (!animate) {
      onDoneRef.current?.();
      return;
    }
    const plan = revealPlan(top.length);
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    const set = (patch: Partial<Flags>) => setF((s) => ({ ...s, ...patch }));

    at(0, () => playDrumroll(2.4));
    if (plan.bronze >= 0)
      at(plan.bronze, () => {
        set({ bronze: true });
        playTada(1);
        medalConfetti("#cd7f32", 0.68);
      });
    if (plan.silver >= 0)
      at(plan.silver, () => {
        set({ silver: true });
        playTada(2);
        medalConfetti("#e8e8e8", 0.32, 1.3);
      });
    at(plan.suspense, () => {
      set({ suspense: true });
      playDrumroll((plan.gold - plan.suspense) / 1000);
    });
    at(plan.gold, () => {
      set({ suspense: false, gold: true });
      playWinner();
      goldShower();
    });
    at(plan.done, () => {
      set({ done: true });
      onDoneRef.current?.();
    });
    return () => timers.forEach(clearTimeout);
    // Kjøres én gang per avspilling (komponenten får ny key ved «Spill av igjen»).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const revealed = [f.gold, f.silver, f.bronze];
  const winner = top[0];

  let caption: ReactNode = null;
  if (f.gold && winner) {
    caption = (
      <span className="pop-in inline-block text-gold">
        👑 {winner.beer.name} er kveldens juleøl!
      </span>
    );
  } else if (f.suspense) {
    caption = <span className="inline-block animate-pulse text-gold">Og vinneren er…</span>;
  } else if (!f.bronze && !f.silver) {
    caption = <span className="inline-block animate-pulse text-snow/80">Trommevirvel, takk… 🥁</span>;
  }

  return (
    <div className="relative">
      {/* Dimmer alt unntatt gullplassen mens spenningen bygger seg opp */}
      <div
        className={`pointer-events-none fixed inset-0 z-20 bg-night/75 transition-opacity duration-700 ${
          f.suspense ? "opacity-100" : "opacity-0"
        }`}
      />

      <div className="relative z-30 mb-6 min-h-14 text-center text-5xl font-bold">{caption}</div>

      <div className="flex items-end justify-center gap-6">
        {[1, 0, 2].map((place) => {
          const r = top[place];
          const style = PLACES[place];
          if (!r) return <div key={place} className="w-64" />;
          const isGold = place === 0;
          const shown = revealed[place];
          return (
            <div key={place} className={`flex w-64 flex-col items-center ${isGold ? "relative z-30" : ""}`}>
              <div className="relative flex h-80 w-full flex-col items-center justify-end pb-4">
                {isGold && shown && <div className="rays" />}
                {shown ? (
                  <div className={f.done ? "bob" : ""} style={{ animationDelay: `${[0, 0.5, 1][place]}s` }}>
                    <div className={`flex flex-col items-center ${isGold ? "drop-in" : "float-in"}`}>
                      <div className="relative">
                        {isGold && <div className="crown-drop absolute -top-14 left-1/2 text-7xl drop-shadow-lg">👑</div>}
                        <BeerImage
                          beer={r.beer}
                          className={`rounded-3xl border-4 shadow-2xl ${
                            isGold ? "h-44 w-44 border-gold" : "h-36 w-36 border-snow"
                          }`}
                        />
                      </div>
                      <div className={`mt-3 text-center font-bold leading-tight ${isGold ? "text-3xl" : "text-2xl"}`}>
                        {r.beer.name}
                      </div>
                      <div className="text-lg text-snow/70">
                        <PlayerChip player={players.find((p) => p.id === r.beer.player_id)} />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className={isGold && f.suspense ? "tension" : ""}>
                    <div className={`text-9xl ${isGold && f.suspense ? "shake-hard" : "wobble"}`}>❓</div>
                  </div>
                )}
              </div>
              <div
                className={`rise flex w-full flex-col items-center justify-start rounded-t-3xl pt-3 shadow-xl ${style.height} ${style.block}`}
                style={{ animationDelay: `${[0.4, 0.8, 0][place]}s` }}
              >
                <div className="text-5xl">{style.medal}</div>
                <div className="text-4xl font-bold">
                  {!shown ? "?" : animate ? <CountUp value={r.scores.total} /> : fmt(r.scores.total)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
