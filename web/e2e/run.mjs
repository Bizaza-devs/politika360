// Builds the site with the e2e fixture (stories with deterministic test AI text), then runs Playwright.
// Usage: npm run test:e2e [-- <playwright args>]
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const fixture = fileURLToPath(new URL("./fixtures/articles.json", import.meta.url));
const run = (cmd, args, env = {}) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32", env: { ...process.env, ...env } });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

if (!process.argv.includes("--no-build")) run("npm", ["run", "build"], { ARTICLES_FILE: fixture });
run("npx", ["playwright", "test", ...process.argv.slice(2).filter((a) => a !== "--no-build")]);
