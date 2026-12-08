"use client";

import { useEffect, useRef, useState } from "react";
import joey from "@/joey.avatar.json";
import { Joey, type JoeyState } from "./Joey";
import type { AvatarFile, JoeyHandle } from "./joey3d/scene";

type Props = {
  state?: JoeyState;
  /** Size of the 2D fallback, in px; the 3D canvas fills its box. */
  fallbackSize: number;
  className?: string;
  label?: string;
};

function webglOk(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Phones and data-saver mode: three.js (about 540 KB) is fetched only when it is wanted. */
const lightweight = () =>
  matchMedia("(max-width: 767px)").matches || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/**
 * Joey in 3D (three.js, built from joey.avatar.json). The 2D Avatar Lab Joey is shown until the scene is
 * ready, and stays when WebGL is missing or the reader prefers reduced motion. three.js is only downloaded
 * when the 3D version is actually used: on wide screens after the page has loaded, on phones only once Joey
 * scrolls into view (or when tapped), and with data saver on only when tapped.
 */
export function Joey3D({ state = "idle", fallbackSize, className = "", label = "Joey, a Politika360 kabalája" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<JoeyHandle | null>(null);
  const stateRef = useRef(state);
  const boxRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [wanted, setWanted] = useState(false);

  // Decide when to load the 3D scene.
  useEffect(() => {
    const box = boxRef.current;
    if (!box || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!lightweight()) {
      const t = window.setTimeout(() => setWanted(true), 0);
      return () => window.clearTimeout(t);
    }
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return; // tap only
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        setWanted(true);
      },
      { rootMargin: "120px" },
    );
    io.observe(box);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!wanted || !canvas || matchMedia("(prefers-reduced-motion: reduce)").matches || !webglOk()) return;
    let cancelled = false;
    import("./joey3d/scene")
      .then(({ mountJoey }) => {
        if (cancelled) return;
        handleRef.current = mountJoey(canvas, joey as AvatarFile, () => !cancelled && setReady(true));
        handleRef.current.setMood(stateRef.current);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      handleRef.current?.dispose();
      handleRef.current = null;
    };
  }, [wanted]);

  useEffect(() => {
    stateRef.current = state;
    handleRef.current?.setMood(state);
  }, [state]);

  return (
    <div
      ref={boxRef}
      role="img"
      aria-label={label}
      data-joey3d={ready ? "3d" : "2d"}
      data-joey3d-wanted={wanted ? "" : undefined}
      onPointerDown={() => setWanted(true)}
      className={`relative ${className}`}
    >
      <canvas ref={canvasRef} aria-hidden className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"}`} />
      {!ready && (
        <div className="absolute inset-0 grid place-items-center" aria-hidden>
          <Joey state={state} size={fallbackSize} followPointer label={label} />
        </div>
      )}
    </div>
  );
}
