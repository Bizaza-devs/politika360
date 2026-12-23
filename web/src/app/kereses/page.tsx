import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { SearchBox } from "@/components/SearchBox";

export const metadata: Metadata = { title: "Keresés – Politika360", description: "Keress a hírek, politikusok, fogalmak, témák és országok között." };

export default function SearchPage() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-20 pt-10">
        <h1 className="mb-5 font-head text-[40px] font-extrabold leading-none tracking-[-0.035em] sm:text-[52px]">Keresés</h1>
        <SearchBox />
      </main>
      <Footer />
    </>
  );
}
