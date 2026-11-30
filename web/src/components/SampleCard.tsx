"use client";

import { useState } from "react";
import { BookOpen, Check, ExternalLink, Sparkles, X } from "lucide-react";
import type { Topic } from "@/lib/content";

const lengths = [
  { key: "summary30s", label: "30 mp" },
  { key: "summary2min", label: "2 perc" },
  { key: "summaryDetailed", label: "Részletes" },
] as const;

type LengthKey = (typeof lengths)[number]["key"];

/** Renders the small markdown subset our topic texts use: paragraphs, ## headings, - lists, **bold**. */
function Prose({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  const inline = (s: string) =>
    s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
    );
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-navy-800">
      {blocks.map((b, i) => {
        if (b.startsWith("## ")) return <h4 key={i} className="pt-1 text-base font-semibold text-navy-900">{b.slice(3)}</h4>;
        if (b.split("\n").every((l) => l.startsWith("- ")))
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {b.split("\n").map((l, j) => <li key={j}>{inline(l.slice(2))}</li>)}
            </ul>
          );
        return <p key={i}>{inline(b)}</p>;
      })}
    </div>
  );
}

export function SampleCard({ topic }: { topic: Topic }) {
  const [len, setLen] = useState<LengthKey>("summary30s");
  const [picked, setPicked] = useState<number | null>(null);
  const q = topic.quiz[0];

  return (
    <article className="overflow-hidden rounded-[22px] bg-white text-left shadow-[var(--shadow-card)] ring-1 ring-navy-100">
      <div className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="rounded-full bg-navy-100 px-3 py-1 text-xs font-semibold text-navy-700">{topic.category}</span>
          <div role="tablist" aria-label="Összefoglaló hossza" className="inline-flex rounded-full bg-navy-50 p-1 ring-1 ring-navy-100">
            {lengths.map((l) => (
              <button
                key={l.key}
                role="tab"
                aria-selected={len === l.key}
                onClick={() => setLen(l.key)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  len === l.key ? "bg-navy-900 text-white" : "text-navy-700 hover:text-navy-900"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <h3 className="mt-5 text-2xl font-semibold text-navy-900 sm:text-3xl">{topic.title}</h3>
        <div className={`mt-4 ${len === "summaryDetailed" ? "max-h-[420px] overflow-y-auto pr-2" : ""}`}>
          <Prose text={topic[len]} />
        </div>

        <section aria-labelledby="miert" className="mt-6 rounded-2xl border-l-4 border-coral-500 bg-coral-100/60 p-5">
          <h4 id="miert" className="font-semibold text-navy-900">Miért érint ez téged?</h4>
          <ul className="mt-2 space-y-2 text-[15px] leading-relaxed text-navy-800">
            {topic.whyItMattersToYou.map((w) => (
              <li key={w} className="flex gap-2">
                <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-coral-600" />
                {w}
              </li>
            ))}
          </ul>
        </section>

        {topic.perspectives.length > 0 && (
          <section aria-labelledby="nezopontok" className="mt-6">
            <h4 id="nezopontok" className="font-semibold text-navy-900">Nézőpontok</h4>
            <div className={`mt-3 grid gap-3 ${topic.perspectives.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
              {topic.perspectives.map((p) => (
                <div key={p.label} className="rounded-2xl bg-navy-50 p-4 ring-1 ring-navy-100">
                  <p className="text-sm font-semibold text-navy-900">{p.label}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-navy-700">{p.summary}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {q && (
          <section aria-labelledby="kviz" className="mt-6 rounded-2xl bg-navy-900 p-5 text-white">
            <h4 id="kviz" className="flex items-center gap-2 text-sm font-semibold text-coral-200">
              <Sparkles className="h-4 w-4" aria-hidden /> Gyors kérdés
            </h4>
            <p className="mt-2 font-medium">{q.question}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {q.options.map((o, i) => {
                const done = picked !== null;
                const right = i === q.answerIndex;
                const state = !done ? "idle" : right ? "right" : i === picked ? "wrong" : "idle";
                return (
                  <button
                    key={o}
                    disabled={done}
                    onClick={() => setPicked(i)}
                    className={`flex items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-left text-sm transition ${
                      state === "right"
                        ? "bg-white text-navy-900 ring-2 ring-coral-500"
                        : state === "wrong"
                          ? "bg-navy-800 text-navy-300 line-through"
                          : "bg-navy-800 hover:bg-navy-700"
                    }`}
                  >
                    {o}
                    {state === "right" && <Check className="h-4 w-4 text-coral-600" aria-label="helyes" />}
                    {state === "wrong" && <X className="h-4 w-4" aria-label="helytelen" />}
                  </button>
                );
              })}
            </div>
            {picked !== null && (
              <p className="mt-3 text-sm text-navy-100" aria-live="polite">
                {picked === q.answerIndex ? "Talált! " : "Majdnem. "}
                {q.explanation}
              </p>
            )}
          </section>
        )}
      </div>

      <footer className="border-t border-navy-100 bg-navy-50 px-6 py-4 sm:px-8">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
          <BookOpen className="h-3.5 w-3.5" aria-hidden /> Források
        </p>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {topic.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-navy-700 underline-offset-2 hover:underline">
                {s.publisher}: {s.title} <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      </footer>
    </article>
  );
}
