import Link from "next/link";
import type { ReactNode } from "react";
import { splitNames } from "@/lib/people";

/**
 * Text with the names of the politicians we have a page about linked to that page (/politikusok/<slug>/).
 * Called while building the JSX (not as a component), so `seen`, shared across one story, links each person once,
 * at the first mention in reading order.
 */
export function linkNames(text: string, seen: Set<string>): ReactNode {
  return splitNames(text, seen).map((p, k) =>
    p.kind === "text" ? (
      <span key={k}>{p.text}</span>
    ) : (
      <Link
        key={k}
        href={`/politikusok/${p.slug}/`}
        data-person-link={p.slug}
        title="Életút a Politikusok rovatban"
        className="underline decoration-ink/40 decoration-dotted decoration-2 underline-offset-[3px] hover:bg-marker hover:decoration-ink"
      >
        {p.text}
      </Link>
    ),
  );
}
