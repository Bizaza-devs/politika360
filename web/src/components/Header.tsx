import Link from "next/link";
import { Search } from "lucide-react";
import { Logo } from "./Logo";
import { AccountButton } from "./AccountButton";
import { ThemeToggle } from "./ThemeToggle";

const LINKS = [
  ["/#friss", "Hírek"],
  ["/orszagok/", "Országok"],
  ["/politikusok/", "Politikusok"],
  ["/alapok/", "Alapok"],
  ["/eu/", "EU-térkép"],
  ["/kviz/", "Kvíz"],
] as const;

/** Logo, menu, search, theme and the account. Everything else (how we work, schools, about) is in the footer. */
export function Header() {
  return (
    <header className="border-b-2 border-ink bg-paper">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-5 py-2.5">
        <Link href="/" aria-label="Politika360, a mai hírek" className="shrink-0">
          <Logo />
        </Link>
        <nav aria-label="Fő navigáció" className="ml-6 hidden flex-1 gap-6 whitespace-nowrap font-head text-[15px] font-semibold lg:flex">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} className="decoration-marker-deep decoration-[3px] underline-offset-[7px] hover:underline">
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <Link href="/kereses/" aria-label="Keresés" title="Keresés" className="rounded-full p-2 hover:bg-mist">
            <Search className="h-5 w-5" aria-hidden />
          </Link>
          <ThemeToggle />
          <AccountButton />
        </div>
      </div>
      {/* Phones and tablets: the same menu as a scrollable row under the logo. */}
      <nav aria-label="Menü" className="flex gap-4 overflow-x-auto border-t border-ink/15 px-5 py-2.5 font-head text-[14px] font-semibold [scrollbar-width:none] sm:gap-6 lg:hidden">
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href} className="shrink-0 hover:underline">
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
