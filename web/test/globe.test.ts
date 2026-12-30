import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import raw from "../../content/conflicts.json";
import { countryAt, subsolar, toLatLng, toXyz, type GlobeData } from "../src/components/globe/geo";

type Ref = { src: number[] };
const data = raw as unknown as Omit<typeof raw, "conflicts"> & {
  conflicts: { id: string; countries: string[]; sources: { url: string }[]; timeline?: Ref[]; views?: Ref[] }[];
};
const shapes = JSON.parse(readFileSync(join(__dirname, "..", "public", "globe", "countries.json"), "utf8")) as GlobeData;

describe("globe", () => {
  it("a point on the sphere leads back to its place", () => {
    for (const [lat, lng] of [[47.5, 19], [-33, 151], [60, -150]]) {
      const [a, b] = toLatLng(...toXyz(lat, lng));
      expect(a).toBeCloseTo(lat, 5);
      expect(b).toBeCloseTo(lng, 5);
    }
  });
  it("finds the country under a tap, the Crimea in Ukraine, and nothing in the ocean", () => {
    expect(countryAt(shapes, 47.5, 19.05)).toBe("HU");
    expect(countryAt(shapes, 45.2, 34.3)).toBe("UA");
    expect(countryAt(shapes, 55.7, 37.6)).toBe("RU");
    expect(countryAt(shapes, -29.6, 28.2)).toBe("LS"); // Lesotho is a hole in South Africa
    expect(countryAt(shapes, 66.5, -175)).toBe("RU"); // Chukotka, beyond the 180th meridian
    expect(countryAt(shapes, 30, -40)).toBe("");
  });
  it("puts the sun where it belongs", () => {
    const [lat, lng] = subsolar(new Date("2026-06-21T12:00:00Z"));
    expect(lat).toBeCloseTo(23.4, 0);
    expect(Math.abs(lng)).toBeLessThan(1);
    expect(subsolar(new Date("2026-12-22T06:00:00Z"))[1]).toBeGreaterThan(85);
  });
  it("every conflict and alliance has known countries and at least two sources", () => {
    const codes = new Set(shapes.countries.map((c) => c.code));
    for (const c of data.conflicts) {
      expect(c.sources.length, c.id).toBeGreaterThanOrEqual(2);
      for (const code of c.countries) expect(codes.has(code), `${c.id} ${code}`).toBe(true);
      for (const s of c.sources) expect(s.url, c.id).toMatch(/^https:/);
      for (const { src } of [...(c.timeline ?? []), ...(c.views ?? [])]) {
        expect(src.length, c.id).toBeGreaterThan(0);
        for (const n of src) expect(c.sources[n - 1], `${c.id} source ${n}`).toBeDefined();
      }
    }
    for (const a of data.alliances) {
      expect(a.sources.length, a.id).toBeGreaterThanOrEqual(2);
      for (const code of a.members) expect(codes.has(code), `${a.id} ${code}`).toBe(true);
    }
  });
});
