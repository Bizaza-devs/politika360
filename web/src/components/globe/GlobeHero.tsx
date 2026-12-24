"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { asset } from "@/lib/asset";
import type { GlobeData } from "./geo";
import type { GlobeHandle } from "./scene";

type Pin = { id: string; name: string; lat: number; lng: number; major: boolean };

/** The living Earth on the front page. It loads after the news, turns by hand, and its pins open the map. */
export function GlobeHero({ pins }: { pins: Pin[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const refs = useRef(new Map<string, HTMLAnchorElement>());
  const handleRef = useRef<GlobeHandle | null>(null);
  const [ready, setReady] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    let gone = false;
    const start = () =>
      Promise.all([import("./scene"), fetch(asset("/globe/countries.json")).then((r) => r.json() as Promise<GlobeData>)])
        .then(([{ mountGlobe }, data]) => {
          if (gone || !canvasRef.current) return;
          handleRef.current = mountGlobe({
            canvas: canvasRef.current,
            data,
            base: asset("/globe"),
            pins,
            hero: true,
            still: matchMedia("(prefers-reduced-motion: reduce)").matches,
            onPins: (list) => {
              for (const p of list) {
                const el = refs.current.get(p.id);
                if (!el) continue;
                el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
                el.style.visibility = p.visible ? "visible" : "hidden";
              }
            },
            onCountry: () => router.push("/terkep/"),
            onReady: () => !gone && setReady(true),
          });
        })
        .catch(() => {}); // No WebGL: the still Earth stays, and the link under it works.
    const t = window.setTimeout(start, 600);
    return () => {
      gone = true;
      window.clearTimeout(t);
      handleRef.current?.dispose();
      handleRef.current = null;
    };
  }, [pins, router]);

  return (
    <div onPointerEnter={() => handleRef.current?.stopSpin()} data-globe-hero={ready ? "ready" : "still"} className="relative mx-auto aspect-square w-full max-w-[470px]">
      <div aria-hidden className={`absolute inset-[13%] rounded-full bg-[radial-gradient(circle_at_66%_34%,#4f86d8,#17346f_45%,#070d22_78%)] shadow-[0_0_60px_#3f8dff88] transition-opacity duration-700 ${ready ? "opacity-0" : ""}`} />
      <canvas ref={canvasRef} aria-hidden className={`absolute inset-0 h-full w-full cursor-grab transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`} />
      <div className={ready ? "" : "hidden"}>
        {pins.map((p) => (
          <Link
            key={p.id}
            ref={(el) => void (el ? refs.current.set(p.id, el) : refs.current.delete(p.id))}
            href={`/terkep/?haboru=${p.id}`}
            data-hero-pin
            aria-label={p.name}
            title={p.name}
            className="absolute left-0 top-0 grid size-8 place-items-center"
            style={{ visibility: "hidden" }}
          >
            <span aria-hidden className={`rounded-full border-2 border-white bg-[#ff5a36] ${p.major ? "size-3.5" : "size-2"}`} />
          </Link>
        ))}
      </div>
    </div>
  );
}
