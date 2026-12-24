import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { NewsReader } from "@/components/NewsReader";
import { getExplains, getFeed, getNews } from "@/lib/news";
import { archivedWritten } from "@/lib/politicians";
import { relatedStories } from "@/lib/related";
import { newsLinks, storyFeed } from "@/lib/slim";
import { writeUp, type FeedStory } from "@/lib/types";

// One static page per written-out story, today's and archived ones (data/archive), so a story's link keeps
// working after it leaves the 48-hour feed. The site is rebuilt whenever the pipeline commits new data.
export const dynamicParams = false;

const written = () => {
  const live = (getFeed()?.stories ?? []).filter((s) => writeUp(s));
  const ids = new Set(live.map((s) => s.id));
  return [...live, ...archivedWritten().filter((s) => !ids.has(s.id))];
};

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

export default async function StoryRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = written().find((s) => s.id === id);
  if (!found) {
    // The "_" page of a build without written stories.
    return (
      <>
        <Header />
        <main className="mx-auto w-full max-w-[760px] flex-1 px-5 py-16 font-text text-[19px]">Most nincs kiírt hír. Nézz vissza később.</main>
        <Footer />
      </>
    );
  }
  const { people: _people, ...story } = found as FeedStory & { people?: string[] };
  void _people;
  // Only the explanations this story refers to; the rest are loaded from /data/explains.json when needed.
  const all = getExplains();
  const needed = Object.fromEntries((writeUp(story)?.background ?? []).flatMap((b) => (b.explainId && all[b.explainId] ? [[b.explainId, all[b.explainId]]] : [])));
  return (
    <>
      <Header />
      <main id="hirek" className="flex-1">
        <NewsReader news={newsLinks(getNews())} explains={needed} feed={storyFeed(getFeed(), story)} storyId={id} related={relatedStories(id)} />
      </main>
      <Footer />
    </>
  );
}
