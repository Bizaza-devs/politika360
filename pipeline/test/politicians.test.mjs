import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { checkPolitician } from "../src/politician-check.mjs";
import { PEOPLE_INDEX } from "../src/people.mjs";

const dir = join(PEOPLE_INDEX, "..");
const index = JSON.parse(readFileSync(PEOPLE_INDEX, "utf8"));

test("every politician page follows the sourcing and neutrality rules", () => {
  const problems = index.people.flatMap((p) => checkPolitician(JSON.parse(readFileSync(join(dir, `${p.slug}.json`), "utf8"))));
  assert.deepEqual(problems, []);
});

test("the checker catches uncited sentences, loaded words and party labels in our voice", () => {
  const period = (sentences) => ({ slug: "x", name: "X", timeline: [{ from: "2020", to: null, title: "Teszt időszak", sentences, sources: [{ publisher: "P", title: "T", url: "https://example.org" }] }] });
  assert.match(checkPolitician(period([{ text: "Egy.", refs: [] }, { text: "Kettő.", refs: [0] }])).join(), /cites no source/);
  assert.match(checkPolitician(period([{ text: "Sikeres évek voltak.", refs: [0] }, { text: "Kettő.", refs: [0] }])).join(), /loaded/);
  assert.match(checkPolitician(period([{ text: "A jobboldali párt tagja lett.", refs: [0] }, { text: "Kettő.", refs: [0] }])).join(), /loaded word or label/);
  assert.deepEqual(checkPolitician(period([{ text: "2020-ban képviselő lett.", refs: [0] }, { text: "Egy bizottság tagja.", refs: [0] }])), []);
});
