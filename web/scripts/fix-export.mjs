// Works around a Next.js static-export mismatch: segment prefetch payloads are written as
// "<route>/__next.<segment>/__PAGE__.txt", but the client router requests
// "<route>/__next.<segment>.__PAGE__.txt", so every prefetch 404s on static hosting.
// We copy each nested payload to the flat name the router asks for.
import { copyFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "out");
let copied = 0;

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (!statSync(p).isDirectory()) continue;
    if (name.startsWith("__next.")) {
      for (const file of readdirSync(p)) {
        const from = join(p, file);
        if (!statSync(from).isFile()) continue;
        const to = join(dir, `${basename(p)}.${file}`);
        if (!existsSync(to)) {
          copyFileSync(from, to);
          copied++;
        }
      }
    }
    walk(p);
  }
}

if (existsSync(out)) walk(out);
console.log(`fix-export: added ${copied} flat prefetch payload(s)`);
