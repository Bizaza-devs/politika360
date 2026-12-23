import { describe, expect, it } from "vitest";
import { search } from "@/lib/search";
import { overlap, withoutRepeats } from "@/lib/slim";
import type { FeedStory } from "@/lib/types";

const story = (id: string, headline: string, lede: string, n = 2) =>
  ({ id, group: "world", category: "Világ", title: id, latest: "2026-12-23T10:00:00Z", reports: Array.from({ length: n }, (_, i) => ({ outlet: `o${i}`, title: "", url: "", published: "" })), ai: { v: 5, category: "Világ", headline, lede, body: [], terms: [] } }) as unknown as FeedStory;

describe("withoutRepeats", () => {
  it("keeps the more covered of two write-ups about one event, and different events", () => {
    const a = story("a", "Donald Trump találkozott Gadi Eisenkot izraeli miniszterelnökkel", "Donald Trump amerikai elnök Floridában találkozott Gadi Eisenkottal.", 2);
    const b = story("b", "Gadi Eisenkot izraeli miniszterelnök találkozott Donald Trumppal", "Gadi Eisenkot Floridában találkozott az amerikai elnökkel.", 5);
    const c = story("c", "Donald Trump eladta a Vöröskereszt székházát", "Az elnök megállapodást kötött az épület eladásáról.");
    expect(withoutRepeats([a, b, c]).map((s) => s.id)).toEqual(["b", "c"]);
  });
  it("overlap is 0 for unrelated texts", () => expect(overlap("Költségvetést fogadott el", "Vihar Rodoszon")).toBe(0));
});

describe("search", () => {
  const items = [
    { k: "hir" as const, t: "Elfogadták a költségvetést", u: "/1/", d: "2026-12-01" },
    { k: "hir" as const, t: "Vita a költségvetésről", u: "/2/", d: "2026-12-20" },
    { k: "ember" as const, t: "Vitézy Dávid", x: "közlekedési miniszter", u: "/3/" },
  ];
  it("ignores accents, matches word beginnings, newest first", () => expect(search(items, "koltsegvetes").map((i) => i.u)).toEqual(["/2/", "/1/"]));
  it("needs every word", () => {
    expect(search(items, "vitezy miniszter").map((i) => i.u)).toEqual(["/3/"]);
    expect(search(items, "vitezy ugyesz")).toEqual([]);
    expect(search(items, "v")).toEqual([]);
  });
});
