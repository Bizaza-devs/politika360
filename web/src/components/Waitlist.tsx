"use client";

import { useState } from "react";

/**
 * Prototype waitlist: nothing leaves the browser yet (no backend in the static build).
 * The success message says so, so we never imply data was collected.
 */
export function Waitlist() {
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <div role="status" className="rounded-2xl bg-white/10 p-6 text-white ring-1 ring-white/20">
        <p className="text-lg font-semibold">Köszi, fel vagy írva! 🎉</p>
        <p className="mt-2 text-sm text-navy-100">
          Ez még prototípus: az e-mail-címed nem ment el sehova, csak ebben a böngészőben jegyeztük meg. Az éles
          várólista az indulással nyílik.
        </p>
      </div>
    );
  }

  return (
    <form
      className="grid gap-3 sm:grid-cols-[1fr_auto]"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        try {
          localStorage.setItem("p360-waitlist", JSON.stringify({ role: data.get("role"), at: new Date().toISOString() }));
        } catch {}
        setSent(true);
      }}
    >
      <label className="sr-only" htmlFor="email">E-mail-cím</label>
      <input
        id="email"
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="te@email.hu"
        className="h-12 rounded-full border-0 bg-white px-5 text-navy-900 placeholder:text-navy-500"
      />
      <button type="submit" className="h-12 rounded-full bg-coral-500 px-6 font-semibold text-navy-900 transition hover:bg-coral-600">
        Feliratkozom
      </button>
      <fieldset className="flex flex-wrap gap-2 sm:col-span-2" aria-label="Ki vagy?">
        {["Diák", "Tanár", "Szülő"].map((r, i) => (
          <label key={r} className="cursor-pointer">
            <input type="radio" name="role" value={r} defaultChecked={i === 0} className="peer sr-only" />
            <span className="inline-block rounded-full px-4 py-1.5 text-sm text-navy-100 ring-1 ring-white/25 peer-checked:bg-white peer-checked:text-navy-900 peer-focus-visible:outline peer-focus-visible:outline-coral-500">
              {r}
            </span>
          </label>
        ))}
      </fieldset>
      <label className="flex items-start gap-2 text-xs text-navy-300 sm:col-span-2">
        <input type="checkbox" required className="mt-0.5 accent-coral-500" />
        Elmúltam 16 éves (vagy szülői hozzájárulásom van), és csak az indulásról kérek értesítést. Mást nem kérünk, és
        nem adjuk tovább.
      </label>
    </form>
  );
}
