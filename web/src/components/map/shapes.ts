import map from "../eu/europe-map.json";

export type Box = { x: number; y: number; w: number; h: number };
export type Shape = { code: string; d: string; main: Box };

/** Bounding box of a country's largest piece: where its name goes and what its portrait shows (no far-off islands). */
function mainBox(d: string): Box {
  let best = { x: 0, y: 0, w: 0, h: 0 };
  for (const part of d.split("M").slice(1)) {
    const n = part.match(/-?\d+(\.\d+)?/g)!.map(Number);
    const xs = n.filter((_, i) => i % 2 === 0);
    const ys = n.filter((_, i) => i % 2 === 1);
    const b = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    if (b.w * b.h > best.w * best.h) best = b;
  }
  return best;
}

export const MAP = { width: map.width, height: map.height, centres: map.centres as Record<string, number[]> };
export const SHAPES: Shape[] = (map.countries as { code: string; d: string }[]).map(({ code, d }) => ({ code, d, main: mainBox(d) }));
