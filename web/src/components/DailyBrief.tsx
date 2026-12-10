import Link from "next/link";
import { ArrowRight, ArrowUpRight, Clock } from "lucide-react";
import { writeUp, type DailySummary, type FeedStory } from "@/lib/types";

const dayFmt = new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric", weekday: "long", timeZone: "Europe/Budapest" });
const timeFmt = new Intl.DateTimeFormat("hu-HU", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Budapest" });

/** True when the summary is recent enough to show: written within two days of the last data update. */
export const dailyIsFresh = (daily: DailySummary | undefined, ref: string): daily is DailySummary =>
  Boolean(daily?.items?.length) && Date.parse(ref) - Date.parse(daily!.generatedAt) < 2 * 864e5;

/**
 * "3 perc alatt a nap": the day's top stories in a few lines, right under the landing. Each line links to the story's
 * own page when it is written out, otherwise to the first outlet's article.
 */
export function DailyBrief({ daily, stories }: { daily: DailySummary; stories: FeedStory[] }) {
  const byId = new Map(stories.map((s) => [s.id, s]));
  return (
    <section id="napi-osszefoglalo" aria-labelledby="harom-perc" className="border-b-2 border-ink bg-mist/60">
      <div className="mx-auto max-w-[1240px] px-5 py-10 lg:py-12">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-ink pb-2.5">
          <h2 id="harom-perc" className="font-head text-[30px] font-extrabold tracking-[-0.03em] sm:text-[34px]">
            3 perc alatt a nap
          </h2>
          <p className="flex items-center gap-1.5 font-head text-[13px] text-ink-soft">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            <span>kb. {daily.minutes || 3} perc</span>
            <span aria-hidden>·</span>
            <time dateTime={daily.generatedAt} className="first-letter:uppercase">
              {dayFmt.format(new Date(daily.generatedAt))}, {timeFmt.format(new Date(daily.generatedAt))}
            </time>
          </p>
        </div>
        <ol className="mt-2 grid gap-x-12 lg:grid-cols-2">
          {daily.items.map((it, i) => {
            const story = byId.get(it.storyId);
            const internal = story && writeUp(story);
            const cls = "inline-flex items-center gap-1 font-head text-[14px] font-bold underline underline-offset-[3px] hover:bg-marker";
            return (
              <li key={`${it.storyId}-${i}`} data-daily-item={it.storyId} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 border-b border-ink/15 py-4">
                <span aria-hidden className="font-head text-[28px] font-extrabold leading-none tabular-nums text-ink/70">
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <p className="font-text text-[18px] leading-[1.45]">{it.text}</p>
                  <p className="mt-1.5">
                    {internal ? (
                      <Link href={`/hir/${it.storyId}/`} className={cls}>
                        Elolvasom <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                      </Link>
                    ) : it.url ? (
                      <a href={it.url} target="_blank" rel="noopener" className={cls}>
                        A forrás <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                      </a>
                    ) : null}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
        <p className="mt-4 max-w-[70ch] font-head text-[13px] leading-snug text-ink-soft">
          Az AI írta a nap kiírt híreiből és a lapok címeiből, ugyanazokkal a szabályokkal, mint a híreket; minden mondatot
          összevetettünk a forrásával.{" "}
          <Link href="/hogyan-dolgozunk/" className="underline underline-offset-[3px] hover:bg-marker">
            Hogyan dolgozunk
          </Link>
        </p>
      </div>
    </section>
  );
}
