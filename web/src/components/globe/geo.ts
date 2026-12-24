// Pure geometry of the globe page: where a place is on the sphere, which country a point is in, where the sun stands.

export type CountryShape = { code: string; name: string; polys: number[][][] };
export type GlobeData = { countries: CountryShape[]; borders: number[][] };
const RAD = Math.PI / 180;

/** Latitude and longitude to a point on a sphere, matching the texture mapping of three.js' SphereGeometry. */
export function toXyz(lat: number, lng: number, r = 1): [number, number, number] {
  const phi = (90 - lat) * RAD;
  const theta = (lng + 180) * RAD;
  return [-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta)];
}

export function toLatLng(x: number, y: number, z: number): [number, number] {
  const r = Math.hypot(x, y, z);
  const lng = Math.atan2(z, -x) / RAD - 180;
  return [90 - Math.acos(y / r) / RAD, lng < -180 ? lng + 360 : lng];
}

function inRing(ring: number[], lng: number, lat: number) {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [ring[i], ring[i + 1], ring[j], ring[j + 1]];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Rings that cross the 180th meridian run past it, so a point is tried on both sides. */
const inRings = (rings: number[][], lng: number, lat: number) =>
  [lng, lng - 360, lng + 360].some((x) => inRing(rings[0], x, lat) && !rings.slice(1).some((h) => inRing(h, x, lat)));

/** ISO code of the country at a point; "" at sea. Small islands and city states catch taps about a degree away. */
export function countryAt(data: GlobeData, lat: number, lng: number): string {
  for (const c of data.countries) for (const rings of c.polys) if (inRings(rings, lng, lat)) return c.code;
  let best = { code: "", d: 1.2 };
  for (const c of data.countries) {
    if (c.polys.reduce((n, p) => n + p[0].length, 0) > 120) continue;
    for (const [outer] of c.polys) {
      const d = Math.hypot(outer[0] - lng, outer[1] - lat);
      if (d < best.d) best = { code: c.code, d };
    }
  }
  return best.code;
}

/** The point where the sun is overhead (accurate to about a degree). */
export function subsolar(date: Date): [number, number] {
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  const day = (date.getTime() - start) / 864e5;
  const g = (2 * Math.PI * (day - 0.5)) / 365.25;
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g);
  const eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const minutes = date.getUTCHours() * 60 + date.getUTCMinutes();
  let lng = -(minutes + eqTime - 720) / 4;
  if (lng < -180) lng += 360;
  if (lng > 180) lng -= 360;
  return [decl / RAD, lng];
}
