import Link from "next/link";
import { Logo } from "./Logo";

const links = [
  { href: "/#hogyan", label: "Hogyan működik" },
  { href: "/#probald-ki", label: "Próbáld ki" },
  { href: "/#modszertan", label: "Módszertan" },
  { href: "/#csomagok", label: "Csomagok" },
  { href: "/iskolaknak/", label: "Iskoláknak" },
  { href: "/#gyik", label: "GYIK" },
];

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-navy-100/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
        <Link href="/" aria-label="Politika360 – főoldal">
          <Logo />
        </Link>
        <nav aria-label="Fő navigáció" className="hidden items-center gap-6 text-sm font-medium text-navy-700 lg:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-navy-900">
              {l.label}
            </Link>
          ))}
        </nav>
        <Link
          href="/#varolista"
          className="rounded-full bg-coral-500 px-4 py-2 text-sm font-semibold text-navy-900 transition hover:bg-coral-600"
        >
          Várólista
        </Link>
      </div>
    </header>
  );
}
