import { SHAPES } from "./shapes";

/** A country lit up among its dark neighbours, for the top of its pages. */
export function CountryPortrait({ code, className = "" }: { code: string; className?: string }) {
  const own = SHAPES.find((s) => s.code === code);
  if (!own) return null;
  const { x, y, w, h } = own.main;
  // Russia and Turkey run off the drawn map: the frame stays inside it.
  const side = Math.min(Math.max(w, h) * 1.35, 700);
  const box = [x + w / 2 - side / 2, y + h / 2 - side / 2, side, side];
  const near = SHAPES.filter((s) => s.code !== code && s.main.x < box[0] + side && s.main.x + s.main.w > box[0] && s.main.y < box[1] + side && s.main.y + s.main.h > box[1]);
  return (
    <svg viewBox={box.map((n) => n.toFixed(1)).join(" ")} aria-hidden className={`[mask-image:radial-gradient(closest-side,#000_62%,transparent)] ${className}`}>
      {near.map((s) => (
        <path key={s.code + s.d.length} d={s.d} fill="#16203f" stroke="#2f3d6d" strokeWidth={side / 420} />
      ))}
      <path d={own.d} fill="#8fbcff" stroke="#e4efff" strokeWidth={side / 260} style={{ filter: `drop-shadow(0 0 ${side / 36}px #4f9dff)` }} />
    </svg>
  );
}
