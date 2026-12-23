import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Joey } from "@/components/Joey";

export const metadata: Metadata = { title: "Nincs ilyen oldal – Politika360" };

export default function NotFound() {
  const link = "font-bold underline decoration-2 underline-offset-[4px] hover:bg-marker";
  return (
    <>
      <Header />
      <main className="mx-auto flex w-full max-w-[760px] flex-1 flex-col items-start gap-5 px-5 py-16">
        <span className="joey-disc rounded-full bg-mist p-3">
          <Joey state="curious" size={96} />
        </span>
        <h1 className="font-head text-[38px] font-extrabold leading-[1.05] tracking-[-0.035em] sm:text-[50px]">Nincs ilyen oldal</h1>
        <p className="max-w-[52ch] font-text text-[20px] leading-[1.5]">
          A link elavult vagy elgépelték. Menj <Link href="/" className={link}>a mai hírekhez</Link>, vagy <Link href="/kereses/" className={link}>keress rá</Link> arra, amit olvasni szerettél volna.
        </p>
      </main>
      <Footer />
    </>
  );
}
