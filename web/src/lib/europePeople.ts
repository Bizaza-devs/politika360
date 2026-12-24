import "server-only";
import data from "@/content/europe-politicians.json";
import { PEOPLE } from "./people";

export type EuropePerson = {
  name: string;
  office: "lead" | "hos" | "hog" | "fm" | "speaker" | "mep";
  title: string;
  /** Members of the European Parliament: political group and national party, as the Parliament lists them. */
  group?: string;
  party?: string;
  sources: { publisher: string; url: string }[];
  /** Our own page with a timeline, when there is one. */
  slug?: string;
};

export const peopleVerifiedAt = data.verifiedAt;
export function getEuropePeople(code: string): EuropePerson[] {
  const list = (data.countries as unknown as Record<string, EuropePerson[]>)[code] ?? [];
  const pages = new Map(PEOPLE.map((p) => [p.name, p.slug]));
  if (code !== "HU") return list;
  // Hungary's leaders have their own pages with a timeline and its sources.
  const leaders = PEOPLE.filter((p) => !p.group.startsWith("Korábbi") && p.group !== "Európai Parlament");
  return [
    ...leaders.map((p) => ({ name: p.name, office: "lead" as const, title: p.role, slug: p.slug, sources: [] })),
    ...list.map((p) => ({ ...p, slug: pages.get(p.name) })),
  ];
}
