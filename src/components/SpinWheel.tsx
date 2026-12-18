import { useEffect, useRef, useState } from "react";
import type { Beer } from "../lib/types";
import { playTick } from "../lib/fx";

const SEGMENT_COLORS = ["#e63946", "#1b6a48", "#ffc93c", "#4cc9f0", "#a4161a", "#2ec4a6"];
const SPIN_MS = 5200;

function point(cx: number, cy: number, r: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)];
}

export function SpinWheel({ beers, onPicked, onClose }: { beers: Beer[]; onPicked: (b: Beer) => void; onClose: () => void }) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<Beer | null>(null);
  const tickTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => void (tickTimer.current && clearTimeout(tickTimer.current)), []);

  const n = beers.length;
  const seg = 360 / n;
  const size = 600;
  const c = size / 2;
  const r = c - 8;

  const spin = () => {
    if (spinning || !n) return;
    const index = Math.floor(Math.random() * n);
    const jitter = (Math.random() - 0.5) * seg * 0.6;
    const target = 360 * 7 + (360 - ((index + 0.5) * seg + jitter));
    setSpinning(true);
    setRotation(target);

    // Tikkelyd som sakker ned
    const start = performance.now();
    const tick = () => {
      const t = (performance.now() - start) / SPIN_MS;
      if (t >= 1) return;
      playTick();
      tickTimer.current = setTimeout(tick, 40 + 400 * t * t);
    };
    tick();

    setTimeout(() => {
      setWinner(beers[index]);
      setTimeout(() => onPicked(beers[index]), 1800);
    }, SPIN_MS + 200);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-night/90 p-8 backdrop-blur">
      <div className="relative" style={{ width: "min(70vh, 80vw)", height: "min(70vh, 80vw)" }}>
        <div className="absolute left-1/2 top-[-18px] z-10 -translate-x-1/2 text-6xl drop-shadow-lg">🔻</div>
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="h-full w-full drop-shadow-2xl"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: spinning ? `transform ${SPIN_MS}ms cubic-bezier(0.15, 0.7, 0.1, 1)` : undefined,
          }}
        >
          {n === 1 ? (
            <circle cx={c} cy={c} r={r} fill={SEGMENT_COLORS[0]} />
          ) : (
            beers.map((b, i) => {
              const [x1, y1] = point(c, c, r, i * seg);
              const [x2, y2] = point(c, c, r, (i + 1) * seg);
              const large = seg > 180 ? 1 : 0;
              const color = SEGMENT_COLORS[i % SEGMENT_COLORS.length];
              return (
                <path
                  key={b.id}
                  d={`M ${c} ${c} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`}
                  fill={n % SEGMENT_COLORS.length === 1 && i === n - 1 ? SEGMENT_COLORS[2] : color}
                  stroke="#fff8ee"
                  strokeWidth={3}
                />
              );
            })
          )}
          {beers.map((b, i) => {
            const mid = (i + 0.5) * seg;
            const label = b.name.length > 18 ? `${b.name.slice(0, 17)}…` : b.name;
            return (
              <g key={`t-${b.id}`} transform={`rotate(${mid} ${c} ${c})`}>
                <text
                  x={c}
                  y={c - r * 0.58}
                  transform={`rotate(-90 ${c} ${c - r * 0.58})`}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#fff"
                  fontSize={Math.max(14, Math.min(28, 260 / n))}
                  fontWeight={700}
                  style={{ paintOrder: "stroke", stroke: "rgba(0,0,0,0.35)", strokeWidth: 3 }}
                >
                  {label}
                </text>
              </g>
            );
          })}
          <circle cx={c} cy={c} r={44} fill="#fff8ee" />
          <text x={c} y={c + 4} textAnchor="middle" dominantBaseline="middle" fontSize={48}>
            🍺
          </text>
        </svg>
      </div>

      {winner ? (
        <div className="pop-in text-center">
          <div className="text-2xl text-snow/70">Neste øl er…</div>
          <div className="text-6xl font-bold text-gold">{winner.name}</div>
        </div>
      ) : (
        <div className="flex gap-4">
          <button className="btn btn-gold px-12 py-5 text-3xl" onClick={spin} disabled={spinning}>
            {spinning ? "Snurrer… 🎡" : "Snurr! 🎡"}
          </button>
          {!spinning && (
            <button className="btn btn-ghost px-8 text-2xl" onClick={onClose}>
              Avbryt
            </button>
          )}
        </div>
      )}
    </div>
  );
}
