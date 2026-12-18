import { CATEGORIES, type Category } from "../lib/types";
import { fmt, type Scores } from "../lib/stats";
import { vibrate } from "../lib/fx";

export function RatingInput({
  category,
  value,
  onChange,
  disabled,
}: {
  category: Category;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="card p-4">
      <div className="mb-2 flex items-baseline justify-between">
        <div className="text-lg font-bold">
          {category.icon} {category.label}
        </div>
        <div className="text-sm font-medium" style={{ color: value ? category.color : undefined }}>
          {value ? category.labels[value - 1] : "Trykk for å stemme"}
        </div>
      </div>
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((n) => {
          const active = value >= n;
          return (
            <button
              key={n}
              type="button"
              disabled={disabled}
              onClick={() => {
                vibrate(15);
                onChange(n);
              }}
              className="flex aspect-square items-center justify-center rounded-2xl text-3xl transition-all duration-150"
              style={{
                background: active ? category.color : "rgba(255,255,255,0.08)",
                transform: value === n ? "scale(1.12)" : "scale(1)",
                filter: active ? "none" : "grayscale(1)",
                opacity: active ? 1 : 0.5,
                boxShadow: active ? "0 4px 0 rgba(0,0,0,0.35)" : "none",
              }}
              aria-label={`${category.label} ${n} av 5`}
            >
              {category.icon}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CategoryBars({ scores, big = false }: { scores: Scores; big?: boolean }) {
  return (
    <div className={big ? "space-y-5" : "space-y-3"}>
      {CATEGORIES.map((c, i) => (
        <div key={c.key}>
          <div className={`mb-1 flex justify-between font-semibold ${big ? "text-3xl" : "text-base"}`}>
            <span>
              {c.icon} {c.label}
            </span>
            <span>{fmt(scores[c.key])}</span>
          </div>
          <div className={`overflow-hidden rounded-full bg-white/10 ${big ? "h-8" : "h-4"}`}>
            <div
              className="grow-bar h-full rounded-full"
              style={{
                width: `${(scores[c.key] / 5) * 100}%`,
                background: c.color,
                animationDelay: `${i * 0.2}s`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ScoreBadge({ value, className = "" }: { value: number; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-gold px-3 py-1 font-bold text-[#3b2400] ${className}`}
    >
      ⭐ {fmt(value)}
    </span>
  );
}
