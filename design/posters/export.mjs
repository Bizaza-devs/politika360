// Politika360 posters: build QR, render each poster-N.html to PDF (A3) + PNG preview,
// then check fonts, overflow, and that the QR decodes from the bare SVG and every poster.
//
// Usage (from design/posters/):  npm install && node export.mjs
// Needs an installed Chrome or Edge (playwright-core drives the system browser).
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { chromium } from "playwright-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "out");
const QR_URL = "https://bizaza-devs.github.io/politika360/";
const INK = "#141a2e";
// A3 at 96 css px per inch: 297 x 420 mm
const VIEWPORT = { width: 1123, height: 1588 };
// PNG preview scale (2 = 2246 x 3176 px, about 192 dpi at A3)
const PNG_SCALE = 2;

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

// 1) QR as SVG: ink modules on white, 4-module quiet zone, error correction M.
const svg = await QRCode.toString(QR_URL, {
  type: "svg",
  errorCorrectionLevel: "M",
  margin: 4,
  color: { dark: INK, light: "#ffffff" },
});
await writeFile(path.join(HERE, "qr.svg"), svg);
console.log("qr.svg written for", QR_URL);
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
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: PNG_SCALE });
  await page.goto(pathToFileURL(path.join(HERE, file)).href, { waitUntil: "networkidle" });
  // posterReady: optional promise for posters that draw something after the fonts load.
  await page.evaluate(async () => { await document.fonts.ready; await window.posterReady; });

  // fonts.check() is also true for families that never loaded, so inspect the faces.
  const missing = await page.evaluate(() => ["Schibsted Grotesk", "Newsreader"].filter((family) =>
    ![...document.fonts].some((f) => f.family.replaceAll('"', "") === family && f.status === "loaded")));

  // Nothing may leave the sheet, and absolutely placed text blocks must not collide.
  const problems = await page.evaluate(() => {
    const sheet = document.querySelector(".poster").getBoundingClientRect();
    const found = [];
    for (const el of document.querySelectorAll(".poster h1 .line, .poster h1, .poster p, .poster .note, .poster .scan, .poster .phone")) {
      const r = el.getBoundingClientRect();
      if (r.right > sheet.right + 0.5 || r.bottom > sheet.bottom + 0.5 || el.scrollHeight > el.clientHeight + 2 && el.clientHeight > 0 && getComputedStyle(el).overflow === "hidden") {
        found.push(`off sheet or clipped: ${el.tagName.toLowerCase()}.${el.className} "${el.textContent.trim().slice(0, 30)}"`);
      }
    }
    const blocks = [...document.querySelectorAll(".poster > h1, .poster > .news, .poster > .note, .poster > .lede, .poster > .cta, .poster > .scan, .poster > .phone, .poster > .side")];
    for (let i = 0; i < blocks.length; i++) {
      for (let j = i + 1; j < blocks.length; j++) {
        const a = blocks[i].getBoundingClientRect();
        const b = blocks[j].getBoundingClientRect();
        if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) {
          found.push(`overlap: .${blocks[i].className || blocks[i].tagName} / .${blocks[j].className || blocks[j].tagName}`);
        }
      }
    }
    return found;
  });

  await page.pdf({ path: path.join(OUT, `${name}.pdf`), preferCSSPageSize: true, printBackground: true });
  const shot = await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: false });
  const got = decode(shot);

  const ok = !missing.length && !problems.length && got === QR_URL;
  if (!ok) failures++;
  console.log(`${name}: pdf+png done | fonts ${missing.length ? "MISSING " + missing.join(", ") : "ok"} | layout ${problems.length ? "PROBLEMS" : "ok"} | QR ${got ?? "NOT FOUND"}`);
  for (const p of problems) console.log("   -", p);
  await page.close();
}

await browser.close();
if (failures) { console.error(`${failures} check(s) failed`); process.exit(1); }
console.log("All checks passed. Output in", OUT);
