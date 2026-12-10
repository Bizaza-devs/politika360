import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { NewsReader } from "@/components/NewsReader";
import { getExplains, getFeed, getNews } from "@/lib/news";
import { archivedWritten } from "@/lib/politicians";
import { writeUp, type Feed } from "@/lib/types";

// One static page per written-out story, today's and archived ones (data/archive), so a story's link keeps
// working after it leaves the 48-hour feed. The site is rebuilt whenever the pipeline commits new data.
export const dynamicParams = false;

const written = () => {
  const live = (getFeed()?.stories ?? []).filter((s) => writeUp(s));
  const ids = new Set(live.map((s) => s.id));
  return [...live, ...archivedWritten().filter((s) => !ids.has(s.id))];
};

/** The feed for a story page: an archived story that is no longer live is added to it, so the reader can show it. */
function feedFor(id: string): Feed | null {
  const feed = getFeed();
  if (feed?.stories.some((s) => s.id === id)) return feed;
  const old = archivedWritten().find((s) => s.id === id);
  if (!old) return feed;
  const { people: _people, ...story } = old;
  void _people;
  return feed ? { ...feed, stories: [...feed.stories, story] } : { version: 2, generatedAt: story.latest, windowHours: 48, outlets: [], failed: [], stories: [story] };
}

export function generateStaticParams() {
  const ids = written().map((s) => ({ id: s.id }));
  // A static export needs at least one page; "_" shows the front page when nothing is written out yet.
  return ids.length ? ids : [{ id: "_" }];
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const ai = written().find((s) => s.id === id)?.ai;
  if (!ai) return {};
  const title = `${ai.headline} – Politika360`;
  return { title, description: ai.lede, openGraph: { title, description: ai.lede, type: "article" } };
}

const dateFmt = new Intl.DateTimeFormat("hu-HU", { weekday: "long", month: "long", day: "numeric", timeZone: "Europe/Budapest" });

export default async function StoryRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const feed = feedFor(id);
  return (
    <>
      <Header date={dateFmt.format(feed ? new Date(feed.generatedAt) : new Date())} />
      <main id="hirek" className="flex-1">
        <NewsReader news={getNews()} explains={getExplains()} feed={feed} storyId={id} />
      </main>
      <Footer />
    </>
  );
}
