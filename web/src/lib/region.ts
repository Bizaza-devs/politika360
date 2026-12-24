// The reader's country and language. Two separate choices: an Italian in Italy starts with Italian news in an Italian
// interface, and can switch the country (Hungary, Luxembourg, ...) without losing the language.
// Nothing leaves the browser: the first guess comes from the device's time zone, not from an IP lookup.

/** Languages the interface speaks, by their own names. Hungarian is the source; the rest are in public/i18n/<code>.json. */
export const LANGUAGES: Record<string, string> = {
  hu: "magyar", en: "English", de: "Deutsch", fr: "français", it: "italiano", es: "español", pt: "português", nl: "Nederlands",
  sv: "svenska", da: "dansk", nb: "norsk", fi: "suomi", is: "íslenska", et: "eesti", lv: "latviešu", lt: "lietuvių",
  pl: "polski", cs: "čeština", sk: "slovenčina", sl: "slovenščina", hr: "hrvatski", bs: "bosanski", sr: "srpski",
  mk: "македонски", sq: "shqip", bg: "български", ro: "română", el: "Ελληνικά", tr: "Türkçe", uk: "українська",
  be: "беларуская", ru: "русский",
};

/** Languages the press of each country writes in; the first one is the default for its readers. */
export const COUNTRY_LANGS: Record<string, string[]> = {
  AT: ["de"], BE: ["nl", "fr"], BG: ["bg"], CY: ["el"], CZ: ["cs"], DE: ["de"], DK: ["da"], EE: ["et"], ES: ["es"], FI: ["fi", "sv"],
  FR: ["fr"], GR: ["el"], HR: ["hr"], HU: ["hu"], IE: ["en"], IT: ["it"], LT: ["lt"], LU: ["fr", "de"], LV: ["lv"], MT: ["en"],
  NL: ["nl"], PL: ["pl"], PT: ["pt"], RO: ["ro"], SE: ["sv"], SI: ["sl"], SK: ["sk"], GB: ["en"], CH: ["de", "fr", "it"], NO: ["nb"],
  IS: ["is"], RS: ["sr"], UA: ["uk"], BA: ["bs", "hr", "sr"], ME: ["sr"], MK: ["mk"], AL: ["sq"], XK: ["sq", "sr"], MD: ["ro"],
  TR: ["tr"], BY: ["be", "ru"], RU: ["ru"],
};

// Some countries share a zone in the tz database; the browser's languages then decide between them.
const ZONES: Record<string, string[]> = {
  Vienna: ["AT"], Brussels: ["BE", "NL", "LU"], Sofia: ["BG"], Prague: ["CZ", "SK"], Berlin: ["DE", "DK", "NO", "SE"], Busingen: ["DE"],
  Copenhagen: ["DK"], Tallinn: ["EE"], Madrid: ["ES"], Helsinki: ["FI"], Mariehamn: ["FI"], Paris: ["FR"], Athens: ["GR"], Zagreb: ["HR"],
  Budapest: ["HU"], Dublin: ["IE"], Rome: ["IT"], Vilnius: ["LT"], Luxembourg: ["LU"], Riga: ["LV"], Malta: ["MT"], Amsterdam: ["NL"],
  Warsaw: ["PL"], Lisbon: ["PT"], Bucharest: ["RO"], Stockholm: ["SE"], Ljubljana: ["SI"], Bratislava: ["SK"], London: ["GB"],
  Zurich: ["CH"], Oslo: ["NO"], Belgrade: ["RS", "HR", "SI", "BA", "ME", "MK", "XK"], Sarajevo: ["BA"], Podgorica: ["ME"], Skopje: ["MK"],
  Tirane: ["AL"], Chisinau: ["MD"], Istanbul: ["TR"], Kiev: ["UA"], Kyiv: ["UA"], Uzhgorod: ["UA"], Zaporozhye: ["UA"], Simferopol: ["UA"],
  Minsk: ["BY"], Moscow: ["RU"], Kaliningrad: ["RU"], Samara: ["RU"], Volgograd: ["RU"], Saratov: ["RU"], Kirov: ["RU"], Astrakhan: ["RU"], Ulyanovsk: ["RU"],
};
const OTHER_ZONES: Record<string, string> = {
  "Asia/Nicosia": "CY", "Asia/Famagusta": "CY", "Atlantic/Reykjavik": "IS", "Atlantic/Canary": "ES", "Africa/Ceuta": "ES",
  "Atlantic/Azores": "PT", "Atlantic/Madeira": "PT", "Asia/Yekaterinburg": "RU", "Asia/Novosibirsk": "RU", "Asia/Vladivostok": "RU",
};

export type Region = { country: string; lang: string };
export const DEFAULT_REGION: Region = { country: "HU", lang: "hu" };

/** "nn-NO" -> "nb", "it-CH" -> "it"; null for a language the interface does not speak. */
export function uiLang(tag: string): string | null {
  const l = tag.toLowerCase().split("-")[0];
  const mapped = l === "no" || l === "nn" ? "nb" : l === "sh" || l === "cnr" ? "sr" : l === "mo" ? "ro" : l;
  return mapped in LANGUAGES ? mapped : null;
}

/** First visit: the country from the time zone, and the language of that country the browser prefers. */
export function guessRegion(timeZone: string, languages: readonly string[]): Region {
  const langs = languages.map(uiLang).filter((l): l is string => !!l);
  const zone = timeZone.startsWith("Europe/") ? ZONES[timeZone.slice(7)] : OTHER_ZONES[timeZone] ? [OTHER_ZONES[timeZone]] : undefined;
  // Outside Europe there is no local edition: the Hungarian one, in the reader's own language.
  if (!zone) return { country: "HU", lang: langs[0] ?? "hu" };
  const regions = languages.map((l) => l.split("-").at(-1)?.toUpperCase());
  const country = zone.find((c) => regions.includes(c)) ?? zone.find((c) => COUNTRY_LANGS[c].some((l) => langs.includes(l))) ?? zone[0];
  return { country, lang: langs.find((l) => COUNTRY_LANGS[country].includes(l)) ?? COUNTRY_LANGS[country][0] };
}

const KEY = "p360-region";
const EVENT = "p360-region";
let cached: Region | null = null;

/** Google's translated copy of the site: it already changes the text, so ours stays out of it. */
export const onTranslateProxy = () => location.hostname.endsWith(".translate.goog");

export function getRegion(): Region {
  if (cached) return cached;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Region | null;
    if (saved && saved.country in COUNTRY_LANGS && saved.lang in LANGUAGES) return (cached = saved);
  } catch {
    // Private mode or a broken value: guess again.
  }
  return (cached = onTranslateProxy() ? DEFAULT_REGION : guessRegion(Intl.DateTimeFormat().resolvedOptions().timeZone ?? "", navigator.languages ?? []));
}

export function setRegion(next: Region) {
  cached = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // The choice lasts until the page is left.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeRegion(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}
export const serverRegion = () => DEFAULT_REGION;

/** The same page through Google Translate: every text on it, in any language. */
export function googleTranslateUrl(href: string, lang: string) {
  const u = new URL(href);
  const host = u.hostname.replace(/-/g, "--").replace(/\./g, "-");
  const to = lang === "nb" ? "no" : lang;
  return `https://${host}.translate.goog${u.pathname}?_x_tr_sl=auto&_x_tr_tl=${to}&_x_tr_hl=${to}`;
}
