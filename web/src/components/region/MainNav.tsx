"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Flag, Globe2, Lightbulb, Newspaper, Users, type LucideIcon } from "lucide-react";
import { Logo } from "../Logo";
import { useRegion } from "@/lib/useRegion";
import { newsPath, peoplePath } from "./countryList";

type Item = { href: string; label: string; icon: LucideIcon; current: boolean };

/** The six menu items; "Hírek" and "Politikusok" lead to the reader's own country. */
function useItems(): Item[] {
  const { country, lang } = useRegion();
  const path = usePathname();
  const people = path.includes("/politikusok/");
  const home = newsPath(country);
  return [
    { href: country === "HU" ? "/#friss" : home, label: "Hírek", icon: Newspaper, current: path === home || path.startsWith("/hir/") },
    { href: "/terkep/", label: "Térkép", icon: Globe2, current: path.startsWith("/terkep/") },
    { href: "/orszagok/", label: "Országok", icon: Flag, current: path.startsWith("/orszagok/") && !people && path !== home },
    { href: peoplePath(country, lang), label: "Politikusok", icon: Users, current: people },
    { href: "/alapok/", label: "Alapok", icon: BookOpen, current: path.startsWith("/alapok/") },
    { href: "/kviz/", label: "Kvíz", icon: Lightbulb, current: path.startsWith("/kviz/") },
  ];
}

export function NavLinks() {
  return useItems().map(({ href, label, current }) => (
    <Link
      key={label}
      href={href}
      aria-current={current ? "page" : undefined}
      className="rounded-full px-3.5 py-2 text-ink-soft hover:text-ink aria-[current=page]:bg-white/12 aria-[current=page]:text-ink"
    >
      {label}
    </Link>
  ));
}

/** Phones and tablets: the whole menu within reach of the thumb. */
export function TabBar() {
  return (
    <nav
      aria-label="Menü"
      className="night fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-line pb-[env(safe-area-inset-bottom)] font-head text-[10.5px] font-semibold lg:hidden"
    >
      {useItems().map(({ href, label, icon: Icon, current }) => (
        <Link key={label} href={href} aria-current={current ? "page" : undefined} className="flex min-w-0 flex-col items-center gap-1 py-2 text-ink-soft aria-[current=page]:text-sky">
          <Icon className="h-5 w-5" aria-hidden />
          <span className="max-w-full truncate">{label}</span>
        </Link>
      ))}
    </nav>
  );
}

export function HomeLink() {
  const { country } = useRegion();
  return (
    <Link href={newsPath(country)} aria-label="Politika360, a mai hírek" className="shrink-0">
      <Logo />
    </Link>
  );
}
