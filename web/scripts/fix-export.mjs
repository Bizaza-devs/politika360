// Works around a Next.js static-export mismatch: segment prefetch payloads are written as
// "<route>/__next.<segment>/__PAGE__.txt", but the client router requests
// "<route>/__next.<segment>.__PAGE__.txt", so every prefetch 404s on static hosting.
// We copy each nested payload to the flat name the router asks for. A dynamic route nests one level
// deeper ("__next.hir/$d$id/__PAGE__.txt" -> "__next.hir.$d$id.__PAGE__.txt").
import { copyFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "out");
let copied = 0;

/** Copies every file under `src` to `dir`, named by its path joined with dots (dynamic segments nest deeper). */
function flatten(src, prefix, dir) {
  for (const file of readdirSync(src)) {
    const from = join(src, file);
    if (statSync(from).isDirectory()) {
      flatten(from, `${prefix}.${file}`, dir);
      continue;
    }
    const to = join(dir, `${prefix}.${file}`);
    if (!existsSync(to)) {
      copyFileSync(from, to);
      copied++;
    }
  }
}

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (!statSync(p).isDirectory()) continue;
    if (name.startsWith("__next.")) flatten(p, basename(p), dir);
    walk(p);
  }
}

if (existsSync(out)) walk(out);
console.log(`fix-export: added ${copied} flat prefetch payload(s)`);
