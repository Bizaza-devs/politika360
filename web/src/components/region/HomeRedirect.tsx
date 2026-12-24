"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getRegion, onTranslateProxy } from "@/lib/region";
import { newsPath } from "./countryList";

/** The front page is the Hungarian edition: readers of another country go on to their own country's news. */
export function HomeRedirect() {
  const router = useRouter();
  useEffect(() => {
    // A link to a part of this page (/#mi-ez) is meant for this page.
    if (onTranslateProxy() || location.hash) return;
    const { country } = getRegion();
    if (country !== "HU") router.replace(newsPath(country));
  }, [router]);
  return null;
}
