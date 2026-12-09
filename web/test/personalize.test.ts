import { describe, expect, it } from "vitest";
import { forYou, matchReasons, pickTop, prefOptions } from "@/lib/personalize";
import { emptyPrefs, type Prefs } from "@/lib/prefs";
import type { Feed, FeedStory } from "@/lib/types";

const REF = "2026-12-09T10:00:00Z";
const ago = (h: number) => new Date(Date.parse(REF) - h * 3600e3).toISOString();
function story(id: string, o: { group?: FeedStory["group"]; reports?: string[]; written?: boolean; at?: number; title?: string; author?: string; terms?: string[] } = {}): FeedStory {
  const reports = (o.reports ?? ["telex", "index"]).map((outlet, i) => ({ outlet, title: `${o.title ?? id} ${i}`, url: `https://x/${id}/${i}`, published: ago(o.at ?? 1), ...(i === 0 && o.author ? { author: o.author } : {}) }));
  return {
    id,
    group: o.group ?? "hu",
    category: o.group === "eu" ? "EU" : o.group === "world" ? "Világ" : "Magyarország",
    title: o.title ?? id,
    latest: ago(o.at ?? 1),
    reports,
    ...(o.written === false
      ? {}
      : { ai: { v: 5, category: o.group === "eu" ? "EU" : o.group === "world" ? "Világ" : "Magyarország", headline: `${id} főcím`, lede: "Lede.", body: ["Body."], terms: (o.terms ?? []).map((term) => ({ term, explanation: "" })), model: "m", generatedAt: REF, basedOn: 2 } }),
  } as FeedStory;
}
const prefs = (p: Partial<Prefs>): Prefs => ({ ...emptyPrefs(), ...p });

describe("pickTop", () => {
  it("prefers Hungarian and EU stories; a world story only when clearly more covered", () => {
    // The world story has more reports and is newer, but counts half: the Hungarian and EU ones lead.
    const top = pickTop([story("world4", { group: "world", reports: ["a", "b", "c", "d"], at: 1 }), story("hu3", { reports: ["a", "b", "c"], at: 2 }), story("eu3", { group: "eu", reports: ["a", "b", "c"], at: 3 })], REF);
    expect(top.map((s) => s.id)).toEqual(["hu3", "eu3", "world4"]);
    const big = pickTop([story("hu3", { reports: ["a", "b", "c"] }), story("world8", { group: "world", reports: ["a", "b", "c", "d", "e", "f", "g", "h"] })], REF);
    expect(big[0].id).toBe("world8");
  });
  it("puts the last day's stories first and falls back to a headline when nothing is written", () => {
    expect(pickTop([story("old", { reports: ["a", "b", "c", "d", "e"], at: 30 }), story("new")], REF).map((s) => s.id)).toEqual(["new", "old"]);
    expect(pickTop([story("w", { group: "world", written: false }), story("h", { written: false })], REF).map((s) => s.id)).toEqual(["h"]);
    expect(pickTop([], REF)).toEqual([]);
  });
});

describe("forYou", () => {
  const stories = [
    story("a", { reports: ["telex"], at: 1 }),
    story("b", { reports: ["index", "telex"], at: 2, author: "Kiss Anna", terms: ["költségvetés"] }),
    story("c", { group: "eu", reports: ["europarl"], at: 3, title: "Az uniós költségvetésről szavaztak" }),
    story("d", { reports: ["hvg"], at: 0.5 }),
  ];
  it("ranks by the number of matched preferences, then by recency", () => {
    const res = forYou(stories, prefs({ outlets: ["telex"], authors: ["kiss anna"], topics: ["költségvetés"] }));
    expect(res.map((r) => r.story.id)).toEqual(["b", "a", "c"]);
    expect(res[0].reasons).toEqual(["telex", "kiss anna", "költségvetés"]);
  });
  it("matches categories and topics inside headlines (with endings)", () => {
    expect(matchReasons(stories[2], prefs({ categories: ["EU"], topics: ["költségvetés"] }))).toEqual(["EU", "költségvetés"]);
  });
  it("is empty without preferences", () => {
    expect(forYou(stories, emptyPrefs())).toEqual([]);
  });
});

describe("prefOptions", () => {
  it("lists outlets, authors and topics from the feed, most frequent first", () => {
    const feed = {
      outlets: [
        { id: "telex", name: "Telex", url: "", group: "hu" },
        { id: "index", name: "In­dex", url: "", group: "hu" },
      ],
      stories: [story("a", { reports: ["telex", "index"], author: "Kiss Anna", terms: ["kata"] }), story("b", { reports: ["telex"], terms: ["kata", "vétó"] })],
    } as unknown as Feed;
    const o = prefOptions(feed);
    expect(o.outlets.map((x) => `${x.name}:${x.count}`)).toEqual(["Telex:2", "Index:1"]);
    expect(o.authors).toEqual([{ name: "Kiss Anna", outlets: ["Telex"], count: 1 }]);
    expect(o.topics.map((t) => t.term)).toEqual(["kata", "vétó"]);
    expect(prefOptions(null)).toEqual({ outlets: [], authors: [], topics: [] });
  });
});
