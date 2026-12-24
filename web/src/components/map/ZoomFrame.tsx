"use client";

import { useRef, useState, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";

const LEVELS = [1, 1.6, 2.4, 3.6];

/** A map that fits every screen: buttons enlarge it, and the enlarged map is moved with a finger, a wheel or the arrow keys. */
export function ZoomFrame({ children }: { children: ReactNode }) {
  const [level, setLevel] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const zoom = (next: number) => {
    const el = box.current;
    if (!el) return;
    // Keep the middle of the view in the middle.
    const x = (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth;
    const y = (el.scrollTop + el.clientHeight / 2) / el.scrollHeight;
    setLevel(next);
    requestAnimationFrame(() => {
      el.scrollLeft = x * el.scrollWidth - el.clientWidth / 2;
      el.scrollTop = y * el.scrollHeight - el.clientHeight / 2;
    });
  };
  const btn = "grid size-11 place-items-center rounded-full border-2 border-ink bg-paper hover:bg-marker disabled:opacity-40";
  return (
    <div className="relative overflow-hidden rounded-2xl border-[1.5px] border-ink bg-mist/40">
      <div ref={box} data-map-scroll className="aspect-[1000/943] w-full overflow-auto overscroll-contain">
        <div style={{ width: `${LEVELS[level] * 100}%` }}>{children}</div>
      </div>
      <div className="absolute right-3 top-3 flex flex-col gap-2">
        <button type="button" aria-label="Térkép nagyítása" disabled={level === LEVELS.length - 1} onClick={() => zoom(level + 1)} className={btn}>
          <Plus className="h-5 w-5" aria-hidden />
        </button>
        <button type="button" aria-label="Térkép kicsinyítése" disabled={level === 0} onClick={() => zoom(level - 1)} className={btn}>
          <Minus className="h-5 w-5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
