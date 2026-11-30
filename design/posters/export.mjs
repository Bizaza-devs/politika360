// Politika360 posters: build QR, render each poster-N.html to PDF (A3) + PNG preview,
// then check that the QR decodes from both the bare SVG and every rendered poster.
//
// Usage (from design/posters/):  npm install && node export.mjs
// Needs an installed Chrome or Edge (playwright-core drives the system browser).
import { readdir, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { chromium } from "playwright-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "out");
const QR_URL = "https://bizaza-devs.github.io/politika360/";
const NAVY = "#0b1f3a";
// A3 at 96 css px per inch: 297 x 420 mm
const VIEWPORT = { width: 1123, height: 1588 };

function decode(pngBuffer) {
  const png = PNG.sync.read(pngBuffer);
  const hit = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  return hit ? hit.data : null;
}

async function launch() {
  for (const channel of ["chrome", "msedge"]) {
    try { return await chromium.launch({ channel }); } catch { /* try next */ }
  }
  throw new Error("No Chrome or Edge found for headless rendering.");
}

// 1) QR as SVG: navy modules on white, 4-module quiet zone, error correction M.
const svg = await QRCode.toString(QR_URL, {
  type: "svg",
  errorCorrectionLevel: "M",
  margin: 4,
  color: { dark: NAVY, light: "#ffffff" },
});
await writeFile(path.join(HERE, "qr.svg"), svg);
console.log("qr.svg written for", QR_URL);

const { mkdir } = await import("node:fs/promises");
await mkdir(OUT, { recursive: true });

const browser = await launch();
let failures = 0;

// 2) Decode the bare QR SVG.
{
  const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
  await page.setContent(`<body style="margin:0;background:#fff"><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}" style="width:600px;height:600px;display:block"></body>`);
  const got = decode(await page.screenshot());
  console.log(`qr.svg decodes to: ${got}`);
  if (got !== QR_URL) failures++;
  await page.close();
}

// 3) Render every poster.
const posters = (await readdir(HERE)).filter((f) => /^poster-\d+\.html$/.test(f)).sort();
for (const file of posters) {
  const name = file.replace(/\.html$/, "");
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(path.join(HERE, file)).href, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);

  const fontsOk = await page.evaluate(() =>
    document.fonts.check('700 40px "Space Grotesk"') && document.fonts.check('400 16px "Inter"'));
  // Content taller than the A3 sheet shows up as poster scrollHeight > clientHeight.
  const overflow = await page.evaluate(() => {
    const p = document.querySelector(".poster");
    return p.scrollHeight - p.clientHeight;
  });

  await page.pdf({ path: path.join(OUT, `${name}.pdf`), preferCSSPageSize: true, printBackground: true });
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: false });

  // QR check on a sharper render of the whole poster, as a phone camera would see it.
  const hi = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 2 });
  await hi.goto(pathToFileURL(path.join(HERE, file)).href, { waitUntil: "networkidle" });
  await hi.evaluate(() => document.fonts.ready);
  const got = decode(await hi.screenshot());
  await hi.close();

  const ok = fontsOk && overflow <= 0 && got === QR_URL;
  if (!ok) failures++;
  console.log(`${name}: pdf+png done | fonts ${fontsOk ? "ok" : "MISSING"} | overflow ${overflow}px | QR ${got ?? "NOT FOUND"}`);
  await page.close();
}

await browser.close();
if (failures) { console.error(`${failures} check(s) failed`); process.exit(1); }
console.log("All checks passed. Output in", OUT);
