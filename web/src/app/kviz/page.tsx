import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { MixedQuiz } from "@/components/MixedQuiz";
import { getTopic, getTopicIndex } from "@/lib/topics";

export const metadata: Metadata = { title: "Kvíz – Politika360", description: "Öt kérdés arról, hogyan működik az állam és az EU. Minden válaszhoz ott a magyarázat." };

export default function QuizPage() {
  const pool = getTopicIndex().map(({ slug, title }) => ({ slug, title, questions: getTopic(slug).quiz ?? [] }));
  const total = pool.reduce((n, t) => n + t.questions.length, 0);
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-[820px] flex-1 px-5 pb-20 pt-10">
        <h1 className="font-head text-[40px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[52px]">Öt kérdés</h1>
        <p className="mb-8 mt-3 max-w-[56ch] font-text text-[20px] leading-[1.5]">
          Mennyire tudod, hogyan működik az állam és az EU? {total} kérdésből húzunk ötöt, és minden válasz után elmagyarázzuk, miért az a jó.
        </p>
        <MixedQuiz pool={pool} />
      </main>
      <Footer />
    </>
  );
}
