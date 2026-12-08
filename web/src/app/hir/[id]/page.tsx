import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { NewsReader } from "@/components/NewsReader";
import { getExplains, getFeed, getNews } from "@/lib/news";
import { writeUp } from "@/lib/types";

// One static page per written-out story; the site is rebuilt whenever the pipeline commits new data.
export const dynamicParams = false;

const written = () => (getFeed()?.stories ?? []).filter((s) => writeUp(s));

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
  const feed = getFeed();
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
