import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export type Category = "EU" | "Magyarország" | "Alapok";

export interface Topic {
  slug: string;
  title: string;
  category: Category;
  icon: string;
  updated: string;
  summary30s: string;
  summary2min: string;
  summaryDetailed: string;
  whyItMattersToYou: string[];
  perspectives: { label: string; summary: string }[];
  keyTerms: { term: string; definition: string }[];
  quiz: { question: string; options: string[]; answerIndex: number; explanation: string }[];
  sources: { title: string; publisher: string; url: string; accessed: string }[];
}

export interface TopicIndexItem {
  slug: string;
  title: string;
  category: Category;
  icon: string;
}

const root = join(process.cwd(), "src", "content");

function readJson<T>(...parts: string[]): T {
  return JSON.parse(readFileSync(join(root, ...parts), "utf8")) as T;
}

export function getTopicIndex(): TopicIndexItem[] {
  return readJson<TopicIndexItem[]>("topics", "index.json");
}

export function getTopic(slug: string): Topic {
  return readJson<Topic>("topics", `${slug}.json`);
}

export function getAllTopics(): Topic[] {
  return getTopicIndex().map((t) => getTopic(t.slug));
}
