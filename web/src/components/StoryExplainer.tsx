"use client";

import { useId, useState } from "react";
import { ChevronDown, Sparkles } from "lucide-react";
import type { FeedStory } from "@/lib/types";

type Props = {
  story: FeedStory;
  /** Opens the full explanation (with example and sources) in the note panel. */
  onOpenTerm: (id: string, el: Element) => void;
  tone?: "paper" | "night";
  /** Show every paragraph straight away (used for the lead story). */
  expanded?: boolean;
};

const genFmt = new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Budapest" });

/**
 * The pipeline's neutral AI description of a story plus its key terms, explained in place,
 * so readers do not have to select anything. Clearly labelled as machine-written.
 */
export function StoryExplainer({ story, onOpenTerm, tone = "paper", expanded = false }: Props) {
  const ai = story.ai;
  const [open, setOpen] = useState(expanded);
  const bodyId = useId();
  if (!ai) return null;
  const night = tone === "night";
  const soft = night ? "text-white/65" : "text-ink-soft";
  const rest = ai.summary.slice(1);

  return (
    <div
      data-story-ai={story.id}
      className={`mt-4 grid gap-x-8 gap-y-4 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] ${night ? "text-white" : ""}`}
    >
      <div className="min-w-0">
        <p className={`flex flex-wrap items-center gap-x-2 font-head text-[12px] font-semibold uppercase tracking-[0.06em] ${soft}`}>
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          <span>Miről szól? AI-összefoglaló</span>
        </p>
        <div id={bodyId} className={`mt-1.5 space-y-2.5 font-text text-[17px] leading-[1.55] ${night ? "text-white/90" : ""}`}>
          <p>{ai.summary[0]}</p>
          {open && rest.map((p, i) => <p key={i}>{p}</p>)}
        </div>
        {rest.length > 0 && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={() => setOpen((v) => !v)}
            className={`mt-2 inline-flex items-center gap-1 font-head text-[13px] font-bold underline underline-offset-[3px] ${
              night ? "decoration-white/40 hover:decoration-marker" : "hover:bg-marker"
            }`}
          >
            {open ? "Kevesebb" : "Bővebben"}
            <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>
        )}
        <p className={`mt-2 font-head text-[12px] leading-snug ${soft}`}>
          A lapok címei és bevezetői alapján gépi összefoglaló ({ai.model}, {genFmt.format(new Date(ai.generatedAt))}).
          Tévedhet: a részletekért olvasd az eredeti cikkeket.
        </p>
      </div>

      <div className={`min-w-0 rounded-xl border-[1.5px] p-4 ${night ? "border-white/25" : "border-ink/20 bg-mist/40"}`}>
        <p className={`font-head text-[12px] font-semibold uppercase tracking-[0.06em] ${soft}`}>Kulcsfogalmak</p>
        <dl className="mt-2 space-y-3">
          {ai.terms.map((t, n) => (
            <div key={t.term}>
              <dt>
                <button
                  type="button"
                  data-term={`ai:${story.id}:${n}`}
                  onClick={(e) => onOpenTerm(`ai:${story.id}:${n}`, e.currentTarget)}
                  className={`term-mark font-head text-[15px] font-bold ${night ? "text-white" : ""}`}
                >
                  {t.term}
                </button>
              </dt>
              <dd className={`mt-0.5 font-text text-[15px] leading-snug ${night ? "text-white/85" : ""}`}>{t.explanation}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
