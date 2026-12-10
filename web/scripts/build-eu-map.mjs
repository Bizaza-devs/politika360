// Builds the simplified Europe map used by /eu/ (src/components/eu/europe-map.json) from Natural Earth's
// 1:50m admin-0 countries (public domain, https://www.naturalearthdata.com/).
// Usage: node scripts/build-eu-map.mjs <ne_50m_admin_0_countries.geojson>
// Download: https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson
// Not part of the build: the output is committed, so the site needs no map library and no tile server.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const input = process.argv[2];
if (!input) {
  console.error("usage: node scripts/build-eu-map.mjs <ne_50m_admin_0_countries.geojson>");
  process.exit(1);
}
const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "src", "components", "eu", "europe-map.json");
const eu = JSON.parse(readFileSync(join(here, "..", "..", "content", "eu-countries.json"), "utf8")).countries.map((c) => c.code);

// Lambert azimuthal equal-area projection centred on Europe: the usual look of EU maps.
const rad = Math.PI / 180;
const lon0 = 12 * rad;
const lat0 = 52 * rad;
function project([lon, lat]) {
  const l = lon * rad;
  const p = lat * rad;
  const k = Math.sqrt(2 / (1 + Math.sin(lat0) * Math.sin(p) + Math.cos(lat0) * Math.cos(p) * Math.cos(l - lon0)));
  return [k * Math.cos(p) * Math.sin(l - lon0), -k * (Math.cos(lat0) * Math.sin(p) - Math.sin(lat0) * Math.cos(p) * Math.cos(l - lon0))];
}

// The visible window (degrees), and the SVG size.
const WIN = { lonMin: -24, lonMax: 44, latMin: 33.5, latMax: 71.5 };
const W = 1000;
const corners = [
  [-11, 34], [-11, 71], [36, 34], [34, 71], [12, 71.2], [-10, 36], [30, 33.8],
].map(project);
const minX = Math.min(...corners.map((c) => c[0]));
const maxX = Math.max(...corners.map((c) => c[0]));
const minY = Math.min(...corners.map((c) => c[1]));
const maxY = Math.max(...corners.map((c) => c[1]));
const scale = W / (maxX - minX);
const H = Math.round((maxY - minY) * scale);
const toSvg = (pt) => {
  const [x, y] = project(pt);
  return [(x - minX) * scale, (y - minY) * scale];
};

// Douglas–Peucker in SVG pixels.
function simplify(points, tol) {
  if (points.length < 4) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = points[a];
    const [bx, by] = points[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    let best = -1;
    let bestD = tol;
    for (let i = a + 1; i < b; i++) {
      // Distance to the chord, or to the end point when the chord has no length (a closed ring).
      const d = len ? Math.abs(dy * points[i][0] - dx * points[i][1] + bx * ay - by * ax) / len : Math.hypot(points[i][0] - ax, points[i][1] - ay);
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best >= 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

const inWindow = ([lon, lat]) => lon >= WIN.lonMin && lon <= WIN.lonMax && lat >= WIN.latMin && lat <= WIN.latMax;
const clamp = ([lon, lat]) => [Math.min(Math.max(lon, WIN.lonMin - 6), WIN.lonMax + 6), Math.min(Math.max(lat, WIN.latMin - 4), WIN.latMax + 4)];

function ringPath(ring, tol) {
  if (!ring.some(inWindow)) return "";
  const pts = simplify(ring.map(clamp).map(toSvg), tol);
  if (pts.length < 3) return "";
  // Drop specks: rings smaller than about a pixel.
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  if (Math.max(...xs) - Math.min(...xs) < 1.2 && Math.max(...ys) - Math.min(...ys) < 1.2) return "";
  return "M" + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L") + "Z";
}

const geo = JSON.parse(readFileSync(input, "utf8"));
const countries = [];
const centres = {};
for (const f of geo.features) {
  const p = f.properties;
  const code = p.ISO_A2_EH && p.ISO_A2_EH !== "-99" ? p.ISO_A2_EH : p.ISO_A2;
  const member = eu.includes(code);
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [];
  // Members get finer outlines than the grey neighbours.
  const tol = member ? 0.6 : 1.2;
  const d = polys.map((poly) => poly.map((ring) => ringPath(ring, tol)).join("")).join("");
  if (!d) continue;
  countries.push({ code, name: p.NAME_HU ?? p.NAME, member, d });
  if (member) {
    // Label/marker point: Natural Earth's label point, projected.
    const [x, y] = toSvg([p.LABEL_X, p.LABEL_Y]);
    centres[code] = [Math.round(x), Math.round(y)];
  }
}
const missing = eu.filter((c) => !countries.some((x) => x.code === c && x.member));
if (missing.length) {
  console.error(`missing members: ${missing.join(", ")}`);
  process.exit(1);
}
countries.sort((a, b) => Number(a.member) - Number(b.member));
mkdirSync(dirname(out), { recursive: true });
writeFileSync(
  out,
  JSON.stringify({
    source: "Natural Earth 1:50m Admin 0 – Countries (public domain), simplified",
    width: W,
    height: H,
    countries: countries.map(({ code, member, d }) => ({ code, member, d })),
    centres,
  }),
);
console.log(`wrote ${out}: ${countries.length} shapes, ${W}x${H}, ${(readFileSync(out).length / 1024).toFixed(0)} KiB`);
