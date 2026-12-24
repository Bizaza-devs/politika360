import { countrySlug } from "@/lib/countrySlug";

/** The 42 countries by code and Hungarian name (the same list as COUNTRY_INFO, usable in the browser). */
export const REGION_COUNTRIES = [
  ["AL", "Albánia"], ["AT", "Ausztria"], ["BE", "Belgium"], ["BY", "Belarusz"], ["BA", "Bosznia-Hercegovina"], ["BG", "Bulgária"],
  ["CY", "Ciprus"], ["CZ", "Csehország"], ["DK", "Dánia"], ["GB", "Egyesült Királyság"], ["MK", "Észak-Macedónia"], ["EE", "Észtország"],
  ["FI", "Finnország"], ["FR", "Franciaország"], ["GR", "Görögország"], ["NL", "Hollandia"], ["HR", "Horvátország"], ["IE", "Írország"],
  ["IS", "Izland"], ["XK", "Koszovó"], ["PL", "Lengyelország"], ["LV", "Lettország"], ["LT", "Litvánia"], ["LU", "Luxemburg"],
  ["HU", "Magyarország"], ["MT", "Málta"], ["MD", "Moldova"], ["ME", "Montenegró"], ["DE", "Németország"], ["NO", "Norvégia"],
  ["IT", "Olaszország"], ["RU", "Oroszország"], ["PT", "Portugália"], ["RO", "Románia"], ["ES", "Spanyolország"], ["CH", "Svájc"],
  ["SE", "Svédország"], ["RS", "Szerbia"], ["SK", "Szlovákia"], ["SI", "Szlovénia"], ["TR", "Törökország"], ["UA", "Ukrajna"],
].map(([code, name]) => ({ code, name, slug: countrySlug(name) }));

export const slugOf = (code: string) => REGION_COUNTRIES.find((c) => c.code === code)!.slug;
/** Where a country's news and politicians live. Hungary has the full front page and the politicians' timelines. */
export const newsPath = (code: string) => (code === "HU" ? "/" : `/orszagok/${slugOf(code)}/`);
export const peoplePath = (code: string, lang = "hu") => (code === "HU" && lang === "hu" ? "/politikusok/" : `/orszagok/${slugOf(code)}/politikusok/`);
