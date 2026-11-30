// Copies the shared content (../content) into src/content so the app can import it at build time.
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, "..", "..", "content");
const dest = join(here, "..", "src", "content");

if (!existsSync(src)) {
  console.error(`sync-content: missing ${src}`);
  process.exit(1);
}
rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true, filter: (p) => !p.endsWith(".md") });
console.log("sync-content: copied ../content -> src/content");
