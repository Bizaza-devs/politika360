import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { FeedStory, Outlet, StoryAi } from "@/lib/types";
import { Coverage } from "./Coverage";

type Props = {
  story: FeedStory;
  ai: StoryAi;
  outlets: Outlet[];
  failed: string[];
  when: (iso: string) => string;
};

/** First one or two sentences of the lede, for the card. */
export function summary(ai: StoryAi): string {
  const sentences = ai.lede.match(/[^.!?]+[.!?]+(\s+|$)/g) ?? [ai.lede];
  return sentences.slice(0, 2).join("").trim();
}

/** A written-out story in the list: headline, a short summary and who covered it. The full text is on its own page. */
export function StoryCard({ story, ai, outlets, failed, when }: Props) {
  const href = `/hir/${story.id}/`;
  return (
    <article id={story.id} data-story={story.id} className="scroll-mt-24 border-t border-ink/12 py-6 first:border-t-0 first:pt-2">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-head text-[13px] text-ink-soft">
        <span className="font-semibold text-ink">{ai.category}</span>
        <span aria-hidden>/</span>
        <time dateTime={story.latest}>{when(story.latest)}</time>
      </p>
      <h3 className="mt-1.5 max-w-[34ch] font-head text-[22px] font-extrabold leading-[1.15] tracking-[-0.02em] sm:text-[24px]">
        <Link href={href} className="underline decoration-transparent decoration-2 underline-offset-[4px] hover:decoration-ink">
          {ai.headline}
        </Link>
      </h3>
      <p className="mt-2 max-w-[62ch] font-text text-[17px] leading-[1.5]">{summary(ai)}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Coverage outlets={outlets.filter((o) => o.group === story.group)} reported={story.reports.map((r) => r.outlet)} failed={failed} />
        <Link
          href={href}
          className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-4 py-1.5 font-head text-[14px] font-bold hover:bg-marker"
        >
          Olvasd el <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </article>
  );
}
