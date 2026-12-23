import { getFeed } from "@/lib/news";
import { getArchive } from "@/lib/politicians";
import { writeUp } from "@/lib/types";

export const dynamic = "force-static";
const SITE = "https://bizaza-devs.github.io/politika360";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The 40 newest written stories as RSS 2.0. */
export function GET() {
  const stories = [...new Map([...getArchive(), ...(getFeed()?.stories ?? [])].filter((s) => writeUp(s)).map((s) => [s.id, s])).values()]
    .sort((a, b) => b.latest.localeCompare(a.latest))
    .slice(0, 40);
  const items = stories.map((s) => {
    const ai = writeUp(s)!;
    const url = `${SITE}/hir/${s.id}/`;
    return `<item><title>${esc(ai.headline)}</title><link>${url}</link><guid>${url}</guid><category>${esc(ai.category)}</category><pubDate>${new Date(s.latest).toUTCString()}</pubDate><description>${esc(ai.lede)}</description></item>`;
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Politika360</title><link>${SITE}/</link><description>Semleges politikai hírek, elmagyarázva.</description><language>hu</language>\n${items.join("\n")}\n</channel></rss>\n`,
    { headers: { "content-type": "application/rss+xml; charset=utf-8" } },
  );
}
