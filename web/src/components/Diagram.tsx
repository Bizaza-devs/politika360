import type { Diagram as D } from "@/lib/types";

const fmt = (v: number) => new Intl.NumberFormat("hu-HU").format(v);

/** Small, data-driven figures for explanations: steps (flow), compared numbers (bars), parts of a whole (split). */
export function Diagram({ d }: { d: D }) {
  return (
    <figure className="mt-5">
      <figcaption className="font-head text-[13px] font-semibold text-ink">{d.title}</figcaption>
      <div className="mt-3">
        {d.type === "flow" && <Flow d={d} />}
        {d.type === "bars" && <Bars d={d} />}
        {d.type === "split" && <Split d={d} />}
      </div>
      {d.source && (
        <a href={d.source} target="_blank" rel="noopener" className="mt-2 inline-block text-[12px] text-ink-soft underline underline-offset-2">
          Az adatok forrása
        </a>
      )}
    </figure>
  );
}

function Flow({ d }: { d: D }) {
  return (
    <ol className="relative space-y-3 pl-7">
      <span aria-hidden className="absolute bottom-2 left-[9px] top-2 w-px bg-ink/25" />
      {d.items.map((it, i) => (
        <li key={it.label} className="relative">
          <span
            aria-hidden
            className="absolute -left-7 top-0.5 flex h-[19px] w-[19px] items-center justify-center rounded-full border border-ink bg-paper font-head text-[10px] font-bold"
          >
            {i + 1}
          </span>
          <p className="font-head text-[14px] font-semibold leading-snug">{it.label}</p>
          {it.note && <p className="text-[14px] leading-snug text-ink-soft">{it.note}</p>}
        </li>
      ))}
    </ol>
  );
}

function Bars({ d }: { d: D }) {
  const max = Math.max(...d.items.map((i) => i.value ?? 0), 1);
  return (
    <ul className="space-y-2.5">
      {d.items.map((it) => (
        <li key={it.label}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="font-head font-medium">{it.label}</span>
            <span className="font-head font-bold tabular-nums">
              {it.value !== undefined ? fmt(it.value) : ""}
              {d.unit ? ` ${d.unit}` : ""}
            </span>
          </div>
          <div className="mt-1 h-2.5 bg-ink/10">
            <div className="h-full bg-ink" style={{ width: `${((it.value ?? 0) / max) * 100}%` }} />
          </div>
          {it.note && <p className="mt-0.5 text-[12px] text-ink-soft">{it.note}</p>}
        </li>
      ))}
    </ul>
  );
}

function Split({ d }: { d: D }) {
  const total = d.items.reduce((a, i) => a + (i.value ?? 0), 0) || 1;
  const fills = ["bg-ink", "bg-marker", "bg-ink/35", "bg-mist", "bg-ink/60"];
  return (
    <div>
      <div className="flex h-5 overflow-hidden border border-ink">
        {d.items.map((it, i) => (
          <div key={it.label} className={fills[i % fills.length]} style={{ width: `${((it.value ?? 0) / total) * 100}%` }} />
        ))}
      </div>
      <ul className="mt-2.5 space-y-1 text-[13px]">
        {d.items.map((it, i) => (
          <li key={it.label} className="flex items-center gap-2">
            <span aria-hidden className={`h-3 w-3 shrink-0 border border-ink ${fills[i % fills.length]}`} />
            <span className="font-head">{it.label}</span>
            <span className="ml-auto font-head font-bold tabular-nums">
              {it.value !== undefined ? fmt(it.value) : ""}
              {d.unit ? ` ${d.unit}` : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
