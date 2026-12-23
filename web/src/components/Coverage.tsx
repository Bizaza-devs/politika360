type Props = {
  outlets: { id: string; name: string }[];
  reported: string[];
  /** Sources the pipeline could not reach this time: drawn faded and dashed, never counted as "did not report". */
  failed?: string[];
  tone?: "night" | "paper";
};

const plain = (name: string) => name.replace(/­/g, "");

/**
 * How many of the outlets in a story's group covered it: a quiet row of dots (filled = wrote about
 * it) and the count. Ink only: yellow is kept for explainable text. Outlets are never labelled
 * politically; hovering a dot shows its name.
 */
export function Coverage({ outlets, reported, failed = [], tone = "paper" }: Props) {
  const set = new Set(reported);
  const down = new Set(failed);
  const n = outlets.filter((o) => set.has(o.id)).length;
  const label = `${n} forrás írt róla a ${outlets.length}-ból`;
  // A long list (the international group) would be a wall of dots: show only the outlets that wrote about it.
  const shown = outlets.length > 15 ? outlets.filter((o) => set.has(o.id)) : outlets;
  const night = tone === "night";
  return (
    <span className="inline-flex items-center gap-2" title={label}>
      <span className="inline-flex items-center gap-[3px]" role="img" aria-label={label}>
        {shown.map((o) => (
          <span
            key={o.id}
            title={down.has(o.id) ? `${plain(o.name)}: nem elérhető most` : plain(o.name)}
            data-down={down.has(o.id) ? "" : undefined}
            className={`h-[7px] w-[7px] rounded-full ${down.has(o.id) ? "opacity-40" : ""} ${
              set.has(o.id)
                ? night
                  ? "bg-white"
                  : "bg-ink"
                : down.has(o.id)
                  ? `border border-dashed ${night ? "border-white" : "border-ink"}`
                  : night
                    ? "bg-white/20"
                    : "bg-ink/15"
            }`}
          />
        ))}
      </span>
      <span aria-hidden className={`font-head text-[12px] font-semibold tabular-nums ${night ? "text-white/70" : "text-ink-soft"}`}>
        {n}/{outlets.length}
      </span>
    </span>
  );
}
