import Link from "next/link";
import { Logo } from "./Logo";

export function Header({ date }: { date?: string }) {
  return (
    <header className="border-b-2 border-ink">
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-end justify-between gap-x-8 gap-y-3 px-5 pb-4 pt-6">
        <div>
          <Link href="/" aria-label="Politika360, a mai hírek">
            <Logo />
          </Link>
          <p className="mt-2 max-w-md font-text text-[17px] italic leading-snug text-ink-soft">
            Nem mondjuk meg, kire szavazz. Megmutatjuk, miről szól.
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <nav aria-label="Fő navigáció" className="flex gap-5 font-head text-[14px] font-semibold">
            <Link href="/#mi-ez" className="hover:underline">
              Mi ez?
            </Link>
            <Link href="/iskolaknak/" className="hover:underline">
              Iskoláknak
            </Link>
            <Link href="/#varolista" className="hover:underline">
              Várólista
            </Link>
          </nav>
          {date && <p className="font-head text-[13px] text-ink-soft first-letter:uppercase">{date}</p>}
        </div>
      </div>
    </header>
  );
}
