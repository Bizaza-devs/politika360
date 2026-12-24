"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { asset } from "@/lib/asset";
import { googleTranslateUrl, onTranslateProxy } from "@/lib/region";
import { translatePage, type Dictionary } from "@/lib/translateDom";
import { useRegion } from "@/lib/useRegion";
import { DemoTag } from "./DemoNote";
import { REGION_COUNTRIES } from "./countryList";

/**
 * Translates the interface into the chosen language, and says plainly that the articles are still in their own language,
 * with a link that opens the whole page translated.
 */
export function Translator() {
  const { lang } = useRegion();
  const path = usePathname();
  const [bar, setBar] = useState<{ lang: string; text: string; link: string } | null>(null);

  useEffect(() => {
    if (lang === "hu" || onTranslateProxy()) return;
    let stop = () => {};
    let left = false;
    fetch(asset(`/i18n/${lang}.json`))
      .then((r) => (r.ok ? (r.json() as Promise<Dictionary>) : null))
      .then((dict) => {
        if (!dict || left) return;
        const names = new Intl.DisplayNames([lang], { type: "region" });
        for (const c of REGION_COUNTRIES) dict[c.name] ??= names.of(c.code) ?? c.name;
        document.documentElement.lang = lang;
        stop = translatePage(document.body, dict, lang);
        setBar({ lang, text: dict["A cikkek az eredeti nyelvükön vannak."], link: dict["Az egész oldal fordítása (Google)"] });
      })
      .catch(() => {}); // Offline: the page stays in Hungarian.
    return () => {
      left = true;
      stop();
      document.documentElement.lang = "hu";
    };
  }, [lang]);

  if (lang === "hu" || bar?.lang !== lang) return null;
  return (
    <p lang={lang} data-translate-bar className="border-b border-line bg-mist px-5 py-2 text-center font-head text-[14px]">
      <DemoTag /> {bar.text}{" "}
      <a
        key={path}
        href="https://translate.google.com/"
        rel="noopener nofollow"
        onClick={(e) => (e.currentTarget.href = googleTranslateUrl(location.href, lang))}
        className="font-bold underline underline-offset-[3px] hover:text-sky"
      >
        {bar.link}
      </a>
    </p>
  );
}
