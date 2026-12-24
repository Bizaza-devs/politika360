"use client";

import { useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";

type Question = { question: string; options: string[]; answerIndex: number; explanation: string };

/**
 * The topic's five-question quiz. Answers stay in the browser (nothing is saved or sent). After a pick the
 * question locks, shows the right answer and the one-sentence explanation from the card.
 */
export function Quiz({ questions, id }: { questions: Question[]; id: string }) {
  const [picked, setPicked] = useState<(number | null)[]>(() => questions.map(() => null));
  const answered = picked.filter((p) => p !== null).length;
  const right = picked.filter((p, i) => p === questions[i].answerIndex).length;

  return (
    <div data-quiz>
      <ol className="space-y-6">
        {questions.map((q, i) => {
          const choice = picked[i];
          const done = choice !== null;
          return (
            <li key={i} className="rounded-xl border border-line bg-surface p-4">
              <fieldset>
                <legend className="font-head text-[17px] font-bold leading-snug">
                  <span className="mr-1.5 tabular-nums text-ink-soft">{i + 1}.</span>
                  {q.question}
                </legend>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {q.options.map((o, k) => {
                    const isRight = k === q.answerIndex;
                    const isPick = k === choice;
                    return (
                      <button
                        key={k}
                        type="button"
                        disabled={done}
                        aria-pressed={isPick}
                        data-option={k}
                        onClick={() => setPicked((p) => p.map((v, j) => (j === i ? k : v)))}
                        className={`flex items-start gap-2 rounded-lg border-[1.5px] px-3 py-2 text-left font-text text-[17px] leading-snug ${
                          done
                            ? isRight
                              ? "border-ink bg-marker font-semibold"
                              : isPick
                                ? "border-ink/60 bg-mist line-through decoration-ink/50"
                                : "border-line text-ink-soft"
                            : "border-ink/30 hover:border-ink hover:bg-mist"
                        }`}
                      >
                        {done && isRight && <Check className="mt-0.5 h-4 w-4 shrink-0" aria-label="helyes válasz" />}
                        {done && isPick && !isRight && <X className="mt-0.5 h-4 w-4 shrink-0" aria-label="a te válaszod" />}
                        <span>{o}</span>
                      </button>
                    );
                  })}
                </div>
                {done && (
                  <p className="mt-3 font-text text-[16px] leading-snug" role="status" id={`${id}-q${i}`}>
                    <span className="font-head text-[14px] font-bold">{choice === q.answerIndex ? "Helyes. " : "Nem ez. "}</span>
                    {q.explanation}
                  </p>
                )}
              </fieldset>
            </li>
          );
        })}
      </ol>
      <div className="mt-5 flex flex-wrap items-center gap-4 font-head text-[15px]">
        <p aria-live="polite" data-quiz-score>
          {answered === questions.length
            ? `Eredmény: ${right} / ${questions.length}`
            : `${answered} / ${questions.length} kérdésre válaszoltál`}
        </p>
        {answered > 0 && (
          <button
            type="button"
            onClick={() => setPicked(questions.map(() => null))}
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-1.5 font-bold hover:bg-mist"
          >
            <RotateCcw className="h-4 w-4" aria-hidden /> Újrakezdem
          </button>
        )}
      </div>
      <p className="mt-2 font-head text-[12.5px] text-ink-soft">A válaszaidat nem mentjük és nem küldjük el sehova.</p>
    </div>
  );
}
