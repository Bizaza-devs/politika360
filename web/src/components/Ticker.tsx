type Item = { title: string; url: string; outlet: string };

function Track({ row, hidden }: { row: Item[]; hidden?: boolean }) {
  return (
    <ul className="flex shrink-0 items-center gap-10 pr-10" aria-hidden={hidden}>
      {row.map((it) => (
        <li key={it.url} className="flex shrink-0 items-center gap-3">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-marker ring-1 ring-ink" />
          <a
            href={it.url}
            target="_blank"
            rel="noopener"
            tabIndex={hidden ? -1 : undefined}
            className="whitespace-nowrap font-head text-[15px] font-semibold text-ink hover:underline"
          >
            {it.title}
          </a>
          <span className="whitespace-nowrap font-head text-[13px] text-ink-soft">{it.outlet}</span>
        </li>
      ))}
    </ul>
  );
}

/** Newsroom-style headline ribbon. CSS-only marquee; pauses on hover and for reduced motion. */
export function Ticker({ items }: { items: Item[] }) {
  const row = items.slice(0, 14);
  if (row.length === 0) return null;
  return (
    <div className="group relative overflow-hidden border-b-2 border-ink bg-paper py-3" aria-label="Legfrissebb címek">
      <div className="ticker-track flex w-max group-hover:[animation-play-state:paused]">
        <Track row={row} />
        <Track row={row} hidden />
      </div>
    </div>
  );
}
