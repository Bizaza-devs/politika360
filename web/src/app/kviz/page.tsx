import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Hero, HERO_LEAD, HERO_TITLE } from "@/components/shell/Hero";
import { Footer } from "@/components/Footer";
import { MixedQuiz } from "@/components/MixedQuiz";
import { getTopic, getTopicIndex } from "@/lib/topics";

export const metadata: Metadata = { title: "Kvíz – Politika360", description: "Öt kérdés arról, hogyan működik az állam és az EU. Minden válaszhoz ott a magyarázat." };

export default function QuizPage() {
  const pool = getTopicIndex().map(({ slug, title }) => ({ slug, title, questions: getTopic(slug).quiz ?? [] }));
  const total = pool.reduce((n, t) => n + t.questions.length, 0);
  return (
    <>
      <Header hero />
      <Hero width="max-w-[820px]">
        <h1 className={HERO_TITLE}>Öt kérdés</h1>
        <p className={HERO_LEAD}>
          Mennyire tudod, hogyan működik az állam és az EU? {total} kérdésből húzunk ötöt, és minden válasz után elmagyarázzuk, miért az a jó.
        </p>
      </Hero>
      <main className="mx-auto w-full max-w-[820px] flex-1 px-5 pb-20 pt-2">
        <MixedQuiz pool={pool} />
      </main>
      <Footer />
    </>
  );
}
