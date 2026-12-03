import type { ReactNode } from "react";
import type { FeedStory, Outlet } from "@/lib/types";
import { Coverage } from "./Coverage";

type Props = {
  story: FeedStory;
  outlets: Outlet[];
  failed: string[];
  outletName: (id: string) => string;
  when: (iso: string) => string;
  /** The headline, with known terms already marked as buttons. */
  title: ReactNode;
  /** Category shown before the meta line (used when all categories are listed together). */
  label?: string;
};

/** A story the pipeline has not written out (yet): the source's own headline, who covered it, and when. */
export function StoryRow({ story, outlets, failed, outletName, when, title, label }: Props) {
  const group = outlets.filter((o) => o.group === story.group);
  return (
    <li id={story.id} data-story={story.id} className="scroll-mt-24 border-t border-ink/12 py-4">
      <h4 className="font-head text-[18px] font-bold leading-[1.25] tracking-[-0.01em]">{title}</h4>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-head text-[13px] text-ink-soft">
        {label && <span className="font-semibold text-ink">{label}</span>}
        <Coverage outlets={group} reported={story.reports.map((r) => r.outlet)} failed={failed} />
        <span>
          {story.reports.map((r, k) => (
            <span key={r.url}>
              {k > 0 && ", "}
              <a href={r.url} target="_blank" rel="noopener" title={r.title} className="font-semibold text-ink underline underline-offset-[3px] hover:bg-marker">
                {outletName(r.outlet)}
              </a>
            </span>
          ))}
          {story.group !== "hu" && <span> (angolul)</span>}
        </span>
        <span aria-hidden>/</span>
        <time dateTime={story.latest}>{when(story.latest)}</time>
      </div>
    </li>
  );
}
