"use client";

import { useState } from "react";
import Link from "next/link";
import { Quiz } from "./alapok/Quiz";

export type QuizPool = { slug: string; title: string; questions: { question: string; options: string[]; answerIndex: number; explanation: string }[] }[];

const N = 5;

/** Five questions from five different topics; `seed` picks them, so the server and the browser agree on the first set. */
function draw(pool: QuizPool, seed: number) {
  let x = seed * 2654435761 + 1;
  const rnd = (n: number) => {
    x = (Math.imul(x ^ (x >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    return x % n;
  };
  const topics = [...pool];
  const out: { topic: QuizPool[number]; q: QuizPool[number]["questions"][number] }[] = [];
  while (out.length < N && topics.length) {
    const [topic] = topics.splice(rnd(topics.length), 1);
    if (topic.questions.length) out.push({ topic, q: topic.questions[rnd(topic.questions.length)] });
  }
  return out;
}

export function MixedQuiz({ pool }: { pool: QuizPool }) {
  const [seed, setSeed] = useState(1);
  const picked = draw(pool, seed);
  return (
    <div>
      <Quiz key={seed} id={`kviz-${seed}`} questions={picked.map((p) => p.q)} />
      <button type="button" onClick={() => setSeed(1 + Math.floor(Math.random() * 1e6))} className="mt-6 rounded-full bg-ink px-6 py-3 font-head text-[15px] font-bold text-paper hover:bg-ink/85">
        Kérek öt másikat
      </button>
      <h2 className="mt-10 font-head text-[20px] font-extrabold tracking-[-0.015em]">Ezekből a témákból jöttek a kérdések</h2>
      <ul className="mt-3 space-y-2">
        {picked.map(({ topic }) => (
          <li key={topic.slug} className="font-head text-[16px] font-semibold">
            <Link href={`/alapok/${topic.slug}/`} className="underline decoration-ink/40 underline-offset-[4px] hover:bg-marker">
              {topic.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
