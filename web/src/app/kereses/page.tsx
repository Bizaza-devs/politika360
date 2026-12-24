import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Hero, HERO_TITLE } from "@/components/shell/Hero";
import { Footer } from "@/components/Footer";
import { SearchBox } from "@/components/SearchBox";

export const metadata: Metadata = { title: "Keresés – Politika360", description: "Keress a hírek, politikusok, fogalmak, témák és országok között." };

export default function SearchPage() {
  return (
    <>
      <Header hero />
      <Hero width="max-w-[760px]">
        <h1 className={HERO_TITLE}>Keresés</h1>
      </Hero>
      <main className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-20 pt-2">
        <SearchBox />
      </main>
      <Footer />
    </>
  );
}
