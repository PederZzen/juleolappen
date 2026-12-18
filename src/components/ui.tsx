import { useMemo, type ReactNode } from "react";
import type { Beer, Player } from "../lib/types";

export function Snow({ count = 36 }: { count?: number }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        size: 0.5 + Math.random() * 1.2,
        duration: 8 + Math.random() * 14,
        delay: -Math.random() * 20,
        drift: -60 + Math.random() * 120,
        opacity: 0.25 + Math.random() * 0.6,
        char: Math.random() > 0.8 ? "❄" : "•",
      })),
    [count],
  );
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      {flakes.map((f) => (
        <span
          key={f.id}
          className="snowflake"
          style={{
            left: `${f.left}%`,
            fontSize: `${f.size}rem`,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            ["--drift" as string]: `${f.drift}px`,
          }}
        >
          {f.char}
        </span>
      ))}
    </div>
  );
}

export function Logo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const cls = { sm: "text-2xl", md: "text-4xl", lg: "text-6xl md:text-7xl" }[size];
  return (
    <h1 className={`${cls} font-bold tracking-tight leading-none select-none`}>
      <span className="wobble mr-1">🍺</span>
      Jule<span className="text-gold">øl</span>
      <span className="text-berry">appen</span>
      <span className="wobble ml-1" style={{ animationDelay: "0.4s" }}>
        🎄
      </span>
    </h1>
  );
}

export function Spinner({ label = "Laster…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-snow/80">
      <div className="text-5xl animate-bounce">🍺</div>
      <div className="text-lg">{label}</div>
    </div>
  );
}

export function CenterScreen({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-10 flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
      {children}
    </div>
  );
}

export function BeerImage({ beer, className = "" }: { beer: Pick<Beer, "image_url" | "name">; className?: string }) {
  if (beer.image_url) {
    return <img src={beer.image_url} alt={beer.name} className={`object-cover ${className}`} loading="lazy" />;
  }
  return (
    <div
      className={`flex items-center justify-center bg-gradient-to-br from-gold/80 to-gold-dark text-[3em] ${className}`}
      aria-label={beer.name}
    >
      🍺
    </div>
  );
}

export function PlayerChip({ player, className = "" }: { player: Player | undefined; className?: string }) {
  if (!player) return <span className={className}>🕵️ Ukjent</span>;
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <span>{player.emoji}</span>
      <span className="font-semibold">{player.name}</span>
    </span>
  );
}

export function Sheet({ children, onClose, title }: { children: ReactNode; onClose: () => void; title: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center" onClick={onClose}>
      <div
        className="pop-in max-h-[94dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-pine p-5 pb-safe shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-2xl font-bold">{title}</h2>
          <button className="rounded-full bg-white/10 px-3 py-1 text-xl" onClick={onClose} aria-label="Lukk">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return <div className="rounded-2xl bg-berry/90 px-4 py-3 font-medium text-white">⚠️ {message}</div>;
}

export function BeerMeta({ beer }: { beer: Beer }) {
  const parts = [beer.brewery, beer.style, beer.abv != null ? `${String(beer.abv).replace(".", ",")} %` : null].filter(
    Boolean,
  );
  if (!parts.length) return null;
  return <div className="text-snow/70">{parts.join(" · ")}</div>;
}
