import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import data from "../../content/europe-politicians.json";
import { COUNTRY_LANGS, googleTranslateUrl, guessRegion, LANGUAGES } from "../src/lib/region";
import { REGION_COUNTRIES } from "../src/components/region/countryList";
import { translate } from "../src/lib/translateDom";

describe("country and language", () => {
  it("starts with the country the device is in, in its language", () => {
    expect(guessRegion("Europe/Rome", ["it-IT", "it"])).toEqual({ country: "IT", lang: "it" });
    expect(guessRegion("Europe/Rome", ["hu-HU"])).toEqual({ country: "IT", lang: "it" });
    expect(guessRegion("Europe/Brussels", ["fr-BE"])).toEqual({ country: "BE", lang: "fr" });
    expect(guessRegion("Europe/Belgrade", ["hr-HR"])).toEqual({ country: "HR", lang: "hr" });
    expect(guessRegion("Europe/Oslo", ["nn-NO"])).toEqual({ country: "NO", lang: "nb" });
  });
  it("outside Europe keeps the Hungarian edition in the reader's language", () => {
    expect(guessRegion("Australia/Brisbane", ["hu-HU"])).toEqual({ country: "HU", lang: "hu" });
    expect(guessRegion("America/New_York", ["en-US"])).toEqual({ country: "HU", lang: "en" });
    expect(guessRegion("Asia/Tokyo", ["ja"])).toEqual({ country: "HU", lang: "hu" });
  });
  it("every country has languages, politicians and sources", () => {
    expect(REGION_COUNTRIES).toHaveLength(42);
    for (const { code } of REGION_COUNTRIES) {
      for (const l of COUNTRY_LANGS[code]) expect(LANGUAGES[l], code).toBeTruthy();
      const people = (data.countries as Record<string, { office: string; name: string; sources: unknown[] }[]>)[code];
      expect(people.length, code).toBeGreaterThan(2);
      for (const p of people) expect(p.sources.length, p.name).toBeGreaterThanOrEqual(p.office === "mep" ? 1 : 2);
    }
  });
  it("every dictionary has the same texts", () => {
    const dir = join(__dirname, "..", "public", "i18n");
    const files = readdirSync(dir);
    expect(files.map((f) => f.slice(0, -5)).sort()).toEqual(Object.keys(LANGUAGES).filter((l) => l !== "hu").sort());
    const keys = Object.keys(JSON.parse(readFileSync(join(dir, "en.json"), "utf8")));
    for (const f of files) expect(Object.keys(JSON.parse(readFileSync(join(dir, f), "utf8"))), f).toEqual(keys);
  });
});

describe("translate", () => {
  const dict = { Hírek: "Nyheter", "Mind a # lap": "Alla # medier" };
  it("keeps the spaces around a text, fills numbers in, and leaves unknown texts alone", () => {
    expect(translate(" Hírek ", dict, "sv")).toBe(" Nyheter ");
    expect(translate("Mind a 20 lap", dict, "sv")).toBe("Alla 20 medier");
    expect(translate("Ismeretlen", dict, "sv")).toBeNull();
  });
  it("writes dates the way the language does", () => {
    expect(translate("december 24. 10:50", {}, "it")).toBe("24 dicembre, 10:50");
  });
  it("links to the same page through Google Translate", () => {
    expect(googleTranslateUrl("https://bizaza-devs.github.io/politika360/eu/", "sv")).toBe(
      "https://bizaza--devs-github-io.translate.goog/politika360/eu/?_x_tr_sl=auto&_x_tr_tl=sv&_x_tr_hl=sv",
    );
  });
});
