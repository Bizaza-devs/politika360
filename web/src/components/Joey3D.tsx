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

/**
 * Joey in 3D (three.js, built from joey.avatar.json). The 2D Avatar Lab Joey is shown until the scene is
 * ready, and stays when WebGL is missing or the reader prefers reduced motion. three.js is only downloaded
 * when the 3D version is actually used.
 */
export function Joey3D({ state = "idle", fallbackSize, className = "", label = "Joey, a Politika360 kabalája" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<JoeyHandle | null>(null);
  const stateRef = useRef(state);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || matchMedia("(prefers-reduced-motion: reduce)").matches || !webglOk()) return;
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
  }, []);

  useEffect(() => {
    stateRef.current = state;
    handleRef.current?.setMood(state);
  }, [state]);

  return (
    <div role="img" aria-label={label} data-joey3d={ready ? "3d" : "2d"} className={`relative ${className}`}>
      <canvas ref={canvasRef} aria-hidden className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"}`} />
      {!ready && (
        <div className="absolute inset-0 grid place-items-center" aria-hidden>
          <Joey state={state} size={fallbackSize} followPointer label={label} />
        </div>
      )}
    </div>
  );
}
