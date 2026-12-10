import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import links from "@/content/topics/links.json";
import type { TopicGroup } from "./topicLinks";

// The 12 "Alapok" topic cards (content/topics/, schema in content/SCHEMA.md), read at build time.

export interface Topic {
  slug: string;
  title: string;
  category: "EU" | "Magyarország" | "Alapok";
  icon: string;
  updated: string;
  summary30s: string;
  summary2min: string;
  summaryDetailed: string;
  whyItMattersToYou: string[];
  perspectives?: { label: string; summary: string }[];
  keyTerms: { term: string; definition: string }[];
  quiz?: { question: string; options: string[]; answerIndex: number; explanation: string }[];
  sources: { title: string; publisher: string; url: string; accessed: string }[];
}

export type TopicCard = Pick<Topic, "slug" | "title" | "icon" | "summary30s"> & { group: TopicGroup };

const dir = join(process.cwd(), "src", "content", "topics");
const read = <T,>(file: string) => JSON.parse(readFileSync(join(dir, file), "utf8")) as T;

export function getTopicIndex(): { slug: string; title: string; category: string; icon: string }[] {
  return read("index.json");
}

export function getTopic(slug: string): Topic {
  return read<Topic>(`${slug}.json`);
}

/** The group a topic is listed under: Magyarország or EU (the "Alapok" cards are placed by links.json). */
export function topicGroup(slug: string): TopicGroup {
  return (links as Record<string, { group: TopicGroup }>)[slug]?.group ?? "Magyarország";
}

export function getTopicCards(): TopicCard[] {
  return getTopicIndex().map((t) => {
    const full = getTopic(t.slug);
    return { slug: t.slug, title: t.title, icon: t.icon, summary30s: full.summary30s, group: topicGroup(t.slug) };
  });
}
