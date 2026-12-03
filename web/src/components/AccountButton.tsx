"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { Filci, type FilciState } from "./Filci";
import { getSaved, SAVED_EVENT, toggleSaved, type Saved } from "@/lib/saved";

/** The account entry: Filci lives here. Reacts when you save a highlight; opens your saved list. */
export function AccountButton() {
  const [open, setOpen] = useState(false);
  const [mood, setMood] = useState<FilciState>("idle");
  const [saved, setSaved] = useState<Saved[]>([]);
  const timer = useRef<number | undefined>(undefined);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Close on Escape (focus returns to the button) and on a click outside the panel.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  useEffect(() => {
    const sync = () => setSaved(getSaved());
    const onSaved = (e: Event) => {
      sync();
      const isNew = (e as CustomEvent<{ saved: boolean }>).detail?.saved;
      setMood(isNew ? "celebrate" : "curious");
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setMood("idle"), 2200);
    };
    const onThinking = (e: Event) => setMood((e as CustomEvent<boolean>).detail ? "thinking" : "idle");
    sync();
    window.addEventListener(SAVED_EVENT, onSaved);
    window.addEventListener("p360:thinking", onThinking);
    return () => {
      window.removeEventListener(SAVED_EVENT, onSaved);
      window.removeEventListener("p360:thinking", onThinking);
    };
  }, []);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="flex items-center gap-2 rounded-full border-2 border-ink bg-paper py-0.5 pl-0.5 pr-3 font-head text-[14px] font-bold shadow-[2px_2px_0_var(--color-ink)] transition-transform active:translate-x-px active:translate-y-px"
      >
        <span className="flex h-9 w-9 items-center justify-center overflow-visible rounded-full bg-mist">
          <Filci state={mood} size={34} followPointer label="Filci, a fiókod" />
        </span>
        Fiókom
        {saved.length > 0 && (
          <span className="rounded-full bg-marker px-1.5 text-[12px] tabular-nums ring-1 ring-ink">{saved.length}</span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Fiókom"
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="absolute right-0 top-[calc(100%+10px)] z-50 w-[300px] origin-top-right rounded-2xl border-2 border-ink bg-paper p-5 shadow-[5px_5px_0_var(--color-ink)]"
          >
            <div className="flex items-start justify-between">
              <Filci state={saved.length ? "happy" : "curious"} size={88} />
              <button onClick={() => setOpen(false)} aria-label="Bezárás" className="rounded p-1 text-ink-soft hover:text-ink">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-2 font-head text-[18px] font-extrabold">Szia, Filci vagyok.</p>
            <p className="mt-1 font-text text-[15px] leading-snug text-ink-soft">
              Itt gyűjtöm, amit elmentettél. A bejelentkezés az app indulásával jön; addig csak ebben a böngészőben
              őrzöm.
            </p>
            <p className="mt-4 font-head text-[13px] font-bold">Mentett fogalmak ({saved.length})</p>
            {saved.length === 0 ? (
              <p className="mt-1 font-text text-[15px] italic text-ink-soft">
                Még üres. Nyiss meg egy magyarázatot, és nyomd meg a „Mentés” gombot.
              </p>
            ) : (
              <ul className="mt-2 flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
                {saved.map((s) => (
                  <li key={s.id} className="flex items-center rounded-full border-[1.5px] border-ink bg-paper">
                    <button
                      className="py-1 pl-3 pr-1 font-head text-[13px] font-semibold hover:underline"
                      onClick={() => {
                        window.dispatchEvent(new CustomEvent("p360:open-term", { detail: s.id }));
                        setOpen(false);
                      }}
                    >
                      {s.term}
                    </button>
                    <button
                      aria-label={`${s.term} törlése`}
                      className="mr-1 rounded-full p-0.5 text-ink-soft hover:bg-mist hover:text-ink"
                      onClick={() => toggleSaved(s.id, s.term)}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
