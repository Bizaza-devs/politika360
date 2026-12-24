import Link from "next/link";
import { Search } from "lucide-react";
import { HomeLink, NavLinks, TabBar } from "./region/MainNav";
import { RegionPicker } from "./region/RegionPicker";
import { AccountButton } from "./AccountButton";
import { ThemeToggle } from "./ThemeToggle";

/**
 * Logo, menu, country and language, search, theme and the account, on the night sky. With `hero` the page's own sky
 * follows without a break; otherwise a dawn-coloured line closes it. Phones and tablets get the menu as a bar at the bottom.
 */
export function Header({ hero = false }: { hero?: boolean }) {
  return (
    <>
      <header className="night relative z-40">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-1 px-4 py-3 sm:gap-4 sm:px-5">
          <HomeLink />
          <nav aria-label="Fő navigáció" className="ml-4 hidden flex-1 gap-1 whitespace-nowrap font-head text-[15px] font-semibold lg:flex">
            <NavLinks />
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
        {!hero && <div aria-hidden className="dawn-line" />}
      </header>
      <TabBar />
    </>
  );
}
