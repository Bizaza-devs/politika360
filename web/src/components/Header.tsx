import Link from "next/link";
import { Logo } from "./Logo";
import { AccountButton } from "./AccountButton";

export function Header({ date }: { date?: string }) {
  return (
    <header className="border-b-2 border-ink bg-paper">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-6 px-5 py-3">
        <div className="flex items-center gap-5">
          <Link href="/" aria-label="Politika360, a mai hírek">
            <Logo />
          </Link>
          <p className="hidden font-text text-[16px] italic text-ink-soft md:block">
            Nem mondjuk meg, kire szavazz. Megmutatjuk, miről szól.
          </p>
        </div>
        <div className="flex items-center gap-5">
          <nav aria-label="Fő navigáció" className="hidden gap-5 font-head text-[14px] font-semibold sm:flex">
            <Link href="/#friss" className="hover:underline">
              Hírek
            </Link>
            <Link href="/#mi-ez" className="hover:underline">
              Mi ez?
            </Link>
            <Link href="/politikusok/" className="hover:underline">
              Politikusok
            </Link>
            <Link href="/hogyan-dolgozunk/" className="hover:underline">
              Hogyan dolgozunk
            </Link>
            <Link href="/iskolaknak/" className="hover:underline">
              Iskoláknak
            </Link>
          </nav>
          {/* Phones have no menu row; the politicians' pages get a short link of their own. */}
          <Link href="/politikusok/" className="font-head text-[14px] font-semibold underline underline-offset-[3px] sm:hidden">
            Politikusok
          </Link>
          {date && <p className="hidden font-head text-[13px] text-ink-soft first-letter:uppercase xl:block">{date}</p>}
          <AccountButton />
        </div>
      </div>
    </header>
  );
}
