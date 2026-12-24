import Link from "next/link";
import { Search } from "lucide-react";
import { HomeLink, NavLinks } from "./region/MainNav";
import { RegionPicker } from "./region/RegionPicker";
import { AccountButton } from "./AccountButton";
import { ThemeToggle } from "./ThemeToggle";

/** Logo, menu, country and language, search, theme and the account. Everything else (how we work, schools, about) is in the footer. */
export function Header() {
  return (
    <header className="border-b-2 border-ink bg-paper">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-1 px-4 py-2.5 sm:gap-4 sm:px-5">
        <HomeLink />
        <nav aria-label="Fő navigáció" className="ml-6 hidden flex-1 gap-6 whitespace-nowrap font-head text-[15px] font-semibold lg:flex">
          <NavLinks className="decoration-marker-deep decoration-[3px] underline-offset-[7px] hover:underline" />
        </nav>
        <div className="flex items-center gap-0.5 sm:gap-2">
          <RegionPicker />
          <Link href="/kereses/" aria-label="Keresés" title="Keresés" className="rounded-full p-1.5 hover:bg-mist sm:p-2">
            <Search className="h-5 w-5" aria-hidden />
          </Link>
          <ThemeToggle />
          <AccountButton />
        </div>
      </div>
      {/* Phones and tablets: the same menu as a scrollable row under the logo. */}
      <nav aria-label="Menü" className="flex gap-4 overflow-x-auto border-t border-ink/15 px-5 py-2.5 font-head text-[14px] font-semibold [scrollbar-width:none] sm:gap-6 lg:hidden">
        <NavLinks className="shrink-0 hover:underline" />
      </nav>
    </header>
  );
}
