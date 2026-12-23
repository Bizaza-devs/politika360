import Link from "next/link";
import data from "@/content/politicians/offices.json";
import { huDate, PEOPLE } from "@/lib/people";

const START = Date.UTC(1990, 0, 1);
const YEARS = [1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025];

/**
 * Who held which office when, since 1990: two rows of bars on one time axis. Every bar looks the same (no party, no
 * "side"); a name links to the person's page when there is one. On phones the chart scrolls sideways, and the list
 * under it says the same in words.
 */
export function OfficeTimeline() {
  const end = Date.parse(`${data.verifiedAt}T00:00:00Z`);
  const at = (d: string | null) => ((d ? Date.parse(`${d}T00:00:00Z`) : end) - START) / (end - START);
  const pages = new Set(PEOPLE.map((p) => p.slug));
  return (
    <section aria-labelledby="ki-mikor" data-offices className="mt-10">
      <h2 id="ki-mikor" className="font-head text-[26px] font-extrabold leading-tight tracking-[-0.025em]">
        Ki mikor volt hivatalban 1990 óta?
      </h2>
      <div className="mt-4 overflow-x-auto pb-2">
        <div className="relative mr-4 min-w-[900px]">
          {data.offices.map((o) => (
            <div key={o.title} className="mb-5">
              <h3 className="mb-1.5 font-head text-[14px] font-bold">{o.title}</h3>
              <ul className="relative h-16">
                {o.terms.map((t) => {
                  const left = at(t.from) * 100;
                  const width = (at(t.to) - at(t.from)) * 100;
                  const text = `${t.name}: ${huDate(t.from)}–${t.to ? huDate(t.to) : "hivatalban"}${t.note ? ` (${t.note})` : ""}`;
                  // A short term has room for the family name written upwards, not for more.
                  const narrow = width < 9;
                  const cls = `absolute top-0 flex h-full items-center justify-center overflow-hidden rounded-[4px] border-[1.5px] border-ink bg-mist font-head font-bold leading-tight ${narrow ? "text-[10px]" : "px-2 text-[14px]"}`;
                  const style = { left: `${left}%`, width: `calc(${width}% - 2px)`, minWidth: 14 };
                  const label = narrow ? <span className="rotate-180 [writing-mode:vertical-rl]">{t.name.split(" ")[0]}</span> : t.name;
                  return (
                    <li key={t.name + t.from}>
                      {pages.has(t.slug) ? (
                        <Link href={`/politikusok/${t.slug}/`} title={text} aria-label={text} className={`${cls} hover:bg-marker`} style={style}>
                          {label}
                        </Link>
                      ) : (
                        <span title={text} className={cls} style={style}>
                          {label}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          <div aria-hidden className="relative h-6 border-t-2 border-ink font-head text-[12px] tabular-nums text-ink-soft">
            {YEARS.map((y) => (
              <span key={y} className="absolute top-1.5" style={{ left: `${at(`${y}-01-01`) * 100}%` }}>
                {y}
              </span>
            ))}
          </div>
        </div>
      </div>
      <details className="mt-1 font-head text-[14px]">
        <summary className="cursor-pointer font-semibold">Pontos dátumok és források</summary>
        <div className="mt-3 grid gap-6 sm:grid-cols-2">
          {data.offices.map((o) => (
            <div key={o.title}>
              <h3 className="font-bold">{o.title}</h3>
              <ol className="mt-1 space-y-1 leading-snug">
                {o.terms.map((t) => (
                  <li key={t.name + t.from}>
                    <span className="font-semibold">{t.name}</span>{" "}
                    <span className="text-ink-soft">
                      {huDate(t.from)} – {t.to ? huDate(t.to) : "hivatalban"}
                      {t.note && ` (${t.note})`}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[13px] text-ink-soft">
          A két elnök közti rövid időszakokban az Országgyűlés elnöke látta el az államfő feladatait. Forrás:{" "}
          {data.sources.map((s, i) => (
            <span key={s.url}>
              {i > 0 && ", "}
              <a href={s.url} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">
                {s.publisher}: {s.title}
              </a>
            </span>
          ))}
          . Ellenőrizve: {huDate(data.verifiedAt)}
        </p>
      </details>
    </section>
  );
}
