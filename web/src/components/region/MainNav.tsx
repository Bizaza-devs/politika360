"use client";

import Link from "next/link";
import { Logo } from "../Logo";
import { useRegion } from "@/lib/useRegion";
import { newsPath, peoplePath } from "./countryList";

/** Menu links; "Hírek" and "Politikusok" lead to the reader's own country. */
export function NavLinks({ className }: { className: string }) {
  const { country, lang } = useRegion();
  const links = [
    [country === "HU" ? "/#friss" : newsPath(country), "Hírek"],
    ["/orszagok/", "Országok"],
    [peoplePath(country, lang), "Politikusok"],
    ["/foldgomb/", "Földgömb"],
    ["/alapok/", "Alapok"],
    ["/eu/", "EU-térkép"],
    ["/kviz/", "Kvíz"],
  ];
  return links.map(([href, label]) => (
    <Link key={label} href={href} className={className}>
      {label}
    </Link>
  ));
}

export function HomeLink() {
  const { country } = useRegion();
  return (
    <Link href={newsPath(country)} aria-label="Politika360, a mai hírek" className="shrink-0">
      <Logo />
    </Link>
  );
}
