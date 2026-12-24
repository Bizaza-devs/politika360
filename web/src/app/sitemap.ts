import type { MetadataRoute } from "next";
import { COUNTRY_INFO } from "@/lib/countries";
import { getFeed } from "@/lib/news";
import { getArchive, getPeopleIndex } from "@/lib/politicians";
import { getTopicIndex } from "@/lib/topics";
import { writeUp } from "@/lib/types";

export const dynamic = "force-static";
const SITE = "https://bizaza-devs.github.io/politika360";

export default function sitemap(): MetadataRoute.Sitemap {
  const stories = new Map([...getArchive(), ...(getFeed()?.stories ?? [])].filter((s) => writeUp(s)).map((s) => [s.id, s.latest]));
  return [
    ...["/", "/orszagok/", "/politikusok/", "/terkep/", "/terkep/europa/", "/alapok/", "/kviz/", "/hogyan-dolgozunk/", "/iskolaknak/"].map((p) => ({ url: SITE + p })),
    ...COUNTRY_INFO.flatMap((c) => [{ url: `${SITE}/orszagok/${c.slug}/` }, { url: `${SITE}/orszagok/${c.slug}/politikusok/` }]),
    ...(getPeopleIndex()?.people ?? []).map((p) => ({ url: `${SITE}/politikusok/${p.slug}/` })),
    ...getTopicIndex().map((t) => ({ url: `${SITE}/alapok/${t.slug}/` })),
    ...[...stories].map(([id, latest]) => ({ url: `${SITE}/hir/${id}/`, lastModified: latest })),
  ];
}
