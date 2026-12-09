import { Check, Gift } from "lucide-react";

/** Grille de tampons : remplis en framboise, la dernière case montre la récompense. */
export function Stamps({ stamps, total, size = "md", fresh = -1 }: { stamps: number; total: number; size?: "sm" | "md"; fresh?: number }) {
  const cols = total <= 6 ? total : total <= 10 ? 5 : total <= 12 ? 6 : 7;
  const dim = size === "sm" ? "h-8 w-8" : "h-11 w-11 sm:h-12 sm:w-12";
  const icon = size === "sm" ? 14 : 20;
  return (
    <div
      role="img"
      aria-label={`${stamps} tampon${stamps > 1 ? "s" : ""} sur ${total}`}
      className="grid justify-items-center gap-2.5"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: total }, (_, i) => {
        const filled = i < stamps;
        const last = i === total - 1;
        return (
          <span
            key={i}
            aria-hidden
            className={`flex ${dim} items-center justify-center rounded-full text-xs font-semibold transition-colors ${
              filled
                ? `bg-framboise text-white shadow-[0_6px_18px_-6px_rgb(226_51_107/0.9)] ${i === fresh ? "pop-in" : ""}`
                : last
                  ? "border border-dashed border-lilas/70 bg-lilas/10 text-lilas"
                  : "text-gris ring-1 ring-trait"
            }`}
          >
            {filled ? <Check size={icon} strokeWidth={3} /> : last ? <Gift size={icon} /> : i + 1}
          </span>
        );
      })}
    </div>
  );
}
