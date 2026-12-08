import { Flag } from "lucide-react";

const NEW_ISSUE = "https://github.com/Bizaza-devs/politika360/issues/new";
const SITE = "https://bizaza-devs.github.io/politika360";

/** A prefilled GitHub "new issue" link: where the mistake is, and room to say what is wrong. No backend involved. */
export function reportUrl(what: string, path: string, quote = ""): string {
  const body = [
    `Hol: ${what}`,
    `Link: ${SITE}${path}`,
    quote ? `\nA mondat:\n> ${quote.slice(0, 600)}` : "",
    "\nMi a hiba? (Mi a helyes, és ha tudod, honnan tudod: link a forráshoz.)\n",
  ]
    .filter(Boolean)
    .join("\n");
  return `${NEW_ISSUE}?${new URLSearchParams({ title: `Hiba: ${what}`.slice(0, 120), body })}`;
}

/** "Hibát találtam" under every story and explanation. Opens GitHub in a new tab. */
export function ReportError({ what, path, quote, className = "" }: { what: string; path: string; quote?: string; className?: string }) {
  return (
    <a
      href={reportUrl(what, path, quote)}
      target="_blank"
      rel="noopener"
      data-report-error
      className={`inline-flex items-center gap-1.5 font-head text-[13px] font-semibold text-ink-soft underline underline-offset-[3px] hover:text-ink ${className}`}
    >
      <Flag className="h-3.5 w-3.5" aria-hidden /> Hibát találtam
    </a>
  );
}
