import Link from "next/link";
import { asset } from "@/lib/asset";
import { Logo } from "./Logo";

const COLS: { title: string; links: [string, string][] }[] = [
  { title: "Olvasnivaló", links: [["/orszagok/", "Hírek országonként"], ["/politikusok/", "Politikusok"], ["/alapok/", "Alapok"], ["/foldgomb/", "Földgömb"], ["/eu/", "EU-térkép"], ["/kviz/", "Kvíz"], ["/kereses/", "Keresés"]] },
  { title: "Rólunk", links: [["/#mi-ez", "Mi ez?"], ["/hogyan-dolgozunk/", "Hogyan dolgozunk"], ["/iskolaknak/", "Iskoláknak"]] },
];

export function Footer() {
  return (
    <footer className="mt-auto border-t-2 border-ink">
      <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-12 sm:grid-cols-[minmax(0,1.6fr)_1fr_1fr]">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-3 font-text text-[17px] leading-snug">Nem mondjuk meg, kire szavazz. Megmutatjuk, miről szól.</p>
          <p className="mt-3 font-text text-[15px] leading-relaxed text-ink-soft">
            Iskolai projekt, 2026. Prototípus. Nem kapcsolódik semmilyen párthoz, és nem fogad el pártpénzt.
          </p>
        </div>
        {COLS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="font-head text-[15px] font-extrabold">{c.title}</h2>
            <ul className="mt-3 space-y-2 font-head text-[14px]">
              {c.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="hover:underline">
                    {label}
                  </Link>
                </li>
              ))}
              {c.title === "Rólunk" && (
                <>
                  <li>
                    <a href={asset("/rss.xml")} className="hover:underline">
                      RSS-csatorna
                    </a>
                  </li>
                  <li>
                    <a href="https://github.com/Bizaza-devs/politika360" rel="noopener" className="hover:underline">
                      A teljes kód és minden forrás a GitHubon
                    </a>
                  </li>
                </>
              )}
            </ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}
