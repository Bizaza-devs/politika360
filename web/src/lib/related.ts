import "server-only";
import { getFeed } from "./news";
import { getArchive, type ArchivedStory } from "./politicians";
import { overlap } from "./slim";
import { writeUp } from "./types";

export type RelatedStory = { id: string; headline: string; latest: string };

let cache: ArchivedStory[] | null = null;
/** Every written story, live and archived, newest first. */
function writtenStories(): ArchivedStory[] {
  if (cache) return cache;
  const archive = getArchive().filter((s) => writeUp(s));
  const seen = new Set(archive.map((s) => s.id));
  const live = (getFeed()?.stories ?? []).filter((s) => writeUp(s) && !seen.has(s.id)).map((s) => ({ ...s, people: [] }));
  return (cache = [...live, ...archive]);
}

/** Up to four other written stories about the same people, terms or subject, the closest first. */
export function relatedStories(id: string, max = 4): RelatedStory[] {
  const all = writtenStories();
  const me = all.find((s) => s.id === id);
  if (!me) return [];
  const ai = writeUp(me)!;
  const terms = new Set(ai.terms.map((t) => t.term.toLocaleLowerCase("hu")));
  return all
    .filter((s) => s.id !== id)
    .map((s) => {
      const other = writeUp(s)!;
      const people = s.people.filter((p) => me.people.includes(p)).length;
      const shared = other.terms.filter((t) => terms.has(t.term.toLocaleLowerCase("hu"))).length;
      const text = overlap(ai.headline, other.headline);
      // A shared prime minister alone says little: some of the words or terms have to match as well.
      return { s, score: text * 4 + shared * 1.2 + Math.min(people, 2) * 0.6 };
    })
    .filter((x) => x.score >= 1.6)
    .sort((a, b) => b.score - a.score || b.s.latest.localeCompare(a.s.latest))
    .slice(0, max)
    .map(({ s }) => ({ id: s.id, headline: writeUp(s)!.headline, latest: s.latest }));
}
