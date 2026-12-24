"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { Joey, type JoeyState } from "./Joey";
import { AuthPanel, PrefsPanel, SavedPanel } from "./AccountPanels";
import { getSaved, SAVED_EVENT, type Saved, type SavedEventDetail } from "@/lib/saved";
import { useAccount } from "@/lib/useAccount";

type Tab = "saved" | "prefs" | "account";
const TABS: { id: Tab; label: string }[] = [
  { id: "saved", label: "Mentések" },
  { id: "prefs", label: "Mi érdekel?" },
  { id: "account", label: "Fiók" },
];

/**
 * The account entry: Joey lives here. Reacts when you save a highlight; opens your saved list, what you care about
 * (outlets, authors, categories, topics) and the sign-in. Everything works without an account, in this browser.
 */
export function AccountButton() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("saved");
  const [mood, setMood] = useState<JoeyState>("idle");
  const [saved, setSaved] = useState<Saved[]>([]);
  const timer = useRef<number | undefined>(undefined);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const account = useAccount();
  const signedIn = account.state.status === "signedIn";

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
      const d = (e as CustomEvent<SavedEventDetail>).detail ?? {};
      if (d.sync) return;
      setMood(d.saved ? "celebrate" : "curious");
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setMood("idle"), 2200);
    };
    const onThinking = (e: Event) => setMood((e as CustomEvent<boolean>).detail ? "thinking" : "idle");
    // Other parts of the page open a given tab, e.g. "Neked" opens "Mi érdekel?".
    const onOpen = (e: Event) => {
      const t = (e as CustomEvent<Tab>).detail;
      setTab(TABS.some((x) => x.id === t) ? t : "saved");
      setOpen(true);
      buttonRef.current?.scrollIntoView({ block: "nearest" });
    };
    sync();
    window.addEventListener(SAVED_EVENT, onSaved);
    window.addEventListener("p360:thinking", onThinking);
    window.addEventListener("p360:open-account", onOpen);
    return () => {
      window.removeEventListener(SAVED_EVENT, onSaved);
      window.removeEventListener("p360:thinking", onThinking);
      window.removeEventListener("p360:open-account", onOpen);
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
        className="flex items-center gap-2 rounded-full border-2 border-ink bg-paper p-0.5 font-head min-[480px]:pr-3 text-[14px] font-bold shadow-[2px_2px_0_var(--color-ink)] transition-transform active:translate-x-px active:translate-y-px"
      >
        <span className="flex h-9 w-9 items-center justify-center overflow-visible rounded-full bg-mist">
          <Joey state={mood} size={34} followPointer label="Joey, a fiókod" />
        </span>
        {/* On narrow phones Joey alone is the button; the name stays for screen readers. */}
        <span className="max-[479px]:sr-only">{account.state.status === "signedIn" ? account.state.username : "Fiókom"}</span>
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
            className="absolute right-0 top-[calc(100%+10px)] z-50 flex max-h-[min(78vh,680px)] w-[min(calc(100vw-24px),380px)] origin-top-right flex-col rounded-2xl border-2 border-ink bg-paper shadow-[5px_5px_0_var(--color-ink)]"
          >
            <div className="flex items-start justify-between px-5 pt-4">
              <div className="flex items-center gap-3">
                <Joey state={saved.length ? "happy" : "curious"} size={56} />
                <p className="font-head text-[17px] font-extrabold leading-tight">
                  Szia, Joey vagyok.
                  <span className="block font-text text-[14px] font-normal text-ink-soft">Itt gyűjtöm, amit elmentettél, és ami érdekel.</span>
                </p>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Bezárás" className="rounded p-1 text-ink-soft hover:text-ink">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div role="tablist" aria-label="Fiókom részei" className="mt-3 flex gap-1 border-b-2 border-ink px-4">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  type="button"
                  id={`fiok-tab-${t.id}`}
                  aria-selected={tab === t.id}
                  aria-controls={`fiok-panel-${t.id}`}
                  onClick={() => setTab(t.id)}
                  className={`-mb-0.5 rounded-t-lg border-2 px-3 py-1.5 font-head text-[13px] font-bold ${
                    tab === t.id ? "border-ink border-b-paper bg-paper" : "border-transparent text-ink-soft hover:text-ink"
                  }`}
                >
                  {t.label}
                  {t.id === "saved" && saved.length > 0 && <span className="ml-1 tabular-nums text-ink-soft">{saved.length}</span>}
                </button>
              ))}
            </div>
            <div role="tabpanel" id={`fiok-panel-${tab}`} aria-labelledby={`fiok-tab-${tab}`} className="min-h-0 overflow-y-auto px-5 pb-5 pt-3">
              {tab === "saved" && <SavedPanel saved={saved} onClose={() => setOpen(false)} />}
              {tab === "prefs" && <PrefsPanel signedIn={signedIn} />}
              {tab === "account" && <AuthPanel account={account} />}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
