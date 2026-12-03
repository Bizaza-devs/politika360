"use client";

import { useState } from "react";

/**
 * Prototype waitlist: nothing leaves the browser (no backend in the static build).
 * The confirmation says so, so we never imply data was collected.
 */
export function Waitlist() {
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <p role="status" className="font-text text-[18px] leading-relaxed">
        <span className="marker-static font-semibold">Felírtunk.</span> Ez még prototípus: az e-mail-címed nem ment el
        sehova. Az éles várólista az indulással nyílik.
      </p>
    );
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setSent(true);
      }}
    >
      {/* Stacked on purpose: the card is narrow (side column), so a row layout squeezed the button. */}
      <label className="font-head text-[13px] font-semibold" htmlFor="email">
        E-mail-cím
      </label>
      <input
        id="email"
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="te@email.hu"
        className="-mt-1 h-12 w-full min-w-0 border-2 border-ink bg-paper px-4 font-head text-[16px] placeholder:text-ink-soft/70 focus:outline-none focus:ring-4 focus:ring-marker"
      />
      <label className="flex items-start gap-2.5 font-head text-[13px] leading-snug text-ink-soft">
        <input type="checkbox" required className="mt-0.5 h-4 w-4 shrink-0 accent-ink" />
        <span>Elmúltam 16 éves (vagy szülői hozzájárulásom van). Csak az indulásról kérek egy e-mailt, mást nem.</span>
      </label>
      <button
        type="submit"
        className="mt-1 h-12 w-full whitespace-nowrap border-2 border-ink bg-marker px-6 font-head text-[15px] font-bold shadow-[3px_3px_0_var(--color-ink)] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[1px_1px_0_var(--color-ink)]"
      >
        Szóljatok, ha indul
      </button>
    </form>
  );
}
