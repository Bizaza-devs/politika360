"use client";

import { Moon, Sun } from "lucide-react";

/** Switches between the light and dark theme and remembers it in this browser. Both icons are in the HTML; CSS shows one. */
export function ThemeToggle() {
  const flip = () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("p360-theme", next);
    } catch {
      // Private mode: the choice lasts until the page is left.
    }
  };
  return (
    <button type="button" onClick={flip} aria-label="Világos vagy sötét mód" title="Világos vagy sötét mód" className="rounded-full p-1.5 hover:bg-mist sm:p-2">
      <Moon className="h-5 w-5 [[data-theme=dark]_&]:hidden" aria-hidden />
      <Sun className="hidden h-5 w-5 [[data-theme=dark]_&]:block" aria-hidden />
    </button>
  );
}
