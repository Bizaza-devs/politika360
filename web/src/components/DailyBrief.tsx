import Link from "next/link";
import { writeUp, type DailySummary, type FeedStory } from "@/lib/types";

const timeFmt = new Intl.DateTimeFormat("hu-HU", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Budapest" });

/** True when the summary is recent enough to show: written within two days of the last data update. */
export const dailyIsFresh = (daily: DailySummary | undefined, ref: string): daily is DailySummary =>
  Boolean(daily?.items?.length) && Date.parse(ref) - Date.parse(daily!.generatedAt) < 2 * 864e5;

/**
 * "3 perc alatt a nap": the day's top stories in a few lines, beside the lead story (under it on phones). Each line links to the story's
 * own page when it is written out, otherwise to the first outlet's article.
 */
export function DailyBrief({ daily, stories }: { daily: DailySummary; stories: FeedStory[] }) {
  const byId = new Map(stories.map((s) => [s.id, s]));
  return (
    <section id="napi-osszefoglalo" aria-labelledby="harom-perc" className="border-t-2 border-ink pb-10 pt-6 lg:border-l-2 lg:border-t-0 lg:pl-8">
      <h2 id="harom-perc" className="font-head text-[27px] font-extrabold leading-[1.1] tracking-[-0.03em]">
        3 perc alatt a nap
      </h2>
      <p className="mt-1 font-head text-[13px] text-ink-soft">
        kb. {daily.minutes || 3} perc, írta az AI{" "}
        <time dateTime={daily.generatedAt}>{timeFmt.format(new Date(daily.generatedAt))}-kor</time>
      </p>
      <ol className="mt-3">
        {daily.items.map((it, i) => {
          const story = byId.get(it.storyId);
          const internal = story && writeUp(story);
          const cls = "font-head text-[13.5px] font-bold underline underline-offset-[3px] hover:bg-marker";
          return (
            <li key={`${it.storyId}-${i}`} data-daily-item={it.storyId} className="border-t border-ink/20 py-3.5 first:border-t-0">
              <p className="font-text text-[17px] leading-[1.42]">
                {it.text}{" "}
                {internal ? (
                  <Link href={`/hir/${it.storyId}/`} className={cls}>
                    Elolvasom
                  </Link>
                ) : it.url ? (
                  <a href={it.url} target="_blank" rel="noopener" className={cls}>
                    A forrás
                  </a>
                ) : null}
              </p>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 font-head text-[13px] leading-snug text-ink-soft">
        Minden mondatot összevetettünk a forrásával.{" "}
        <Link href="/hogyan-dolgozunk/" className="underline underline-offset-[3px] hover:bg-marker">
          Hogyan dolgozunk
        </Link>
      </p>
    </section>
  );
}
