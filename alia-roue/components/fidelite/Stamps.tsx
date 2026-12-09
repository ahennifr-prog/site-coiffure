import { Check, Gift } from "lucide-react";

/** Grille de tampons. La dernière case montre la récompense. Variante « premium » pour la carte de la cliente. */
export function Stamps({
  stamps,
  total,
  size = "md",
  fresh = -1,
  premium = false,
}: {
  stamps: number;
  total: number;
  size?: "sm" | "md";
  fresh?: number;
  premium?: boolean;
}) {
  const cols = total <= 6 ? total : total <= 10 ? 5 : total <= 12 ? 6 : 7;
  const label = `${stamps} tampon${stamps > 1 ? "s" : ""} sur ${total}`;

  if (premium) {
    return (
      <div role="img" aria-label={label} className="grid gap-2.5 min-[360px]:gap-3.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: total }, (_, i) => {
          const filled = i < stamps;
          const last = i === total - 1;
          const kind = filled ? (i === fresh ? "tampon-plein tampon-nouveau" : "tampon-plein") : last ? "tampon-cadeau" : "tampon-vide";
          return (
            <span key={i} aria-hidden className="tampon-entree flex justify-center" style={{ "--i": i } as React.CSSProperties}>
              <span
                className={`flex aspect-square w-full max-w-14 items-center justify-center rounded-full text-sm font-medium ${kind} ${
                  filled ? "text-white" : last ? "text-[#ece2ff]" : "text-argent/80"
                }`}
              >
                {filled ? (
                  <Check strokeWidth={3.2} className="h-1/2 w-1/2 drop-shadow-[0_1px_1px_rgb(120_20_60/0.5)]" />
                ) : last ? (
                  <Gift strokeWidth={1.8} className="h-[45%] w-[45%]" />
                ) : (
                  i + 1
                )}
              </span>
            </span>
          );
        })}
      </div>
    );
  }

  const dim = size === "sm" ? "h-8 w-8" : "h-11 w-11 sm:h-12 sm:w-12";
  const icon = size === "sm" ? 14 : 20;
  return (
    <div role="img" aria-label={label} className="grid justify-items-center gap-2.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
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
