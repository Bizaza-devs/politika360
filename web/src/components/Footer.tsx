import Link from "next/link";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="mt-auto border-t-2 border-ink">
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-start justify-between gap-8 px-5 py-10">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-3 font-text text-[15px] leading-relaxed text-ink-soft">
            Iskolai projekt, 2026. Prototípus. Nem kapcsolódik semmilyen párthoz, és nem fogad el pártpénzt.
          </p>
        </div>
        <ul className="space-y-2 font-head text-[14px]">
          <li>
            <Link href="/hogyan-dolgozunk/" className="hover:underline">
              Hogyan dolgozunk
            </Link>
          </li>
          <li>
            <Link href="/iskolaknak/" className="hover:underline">
              Iskoláknak
            </Link>
          </li>
          <li>
            <a href="https://github.com/Bizaza-devs/politika360" rel="noopener" className="hover:underline">
              Minden hír és magyarázat forrásokkal a GitHubon
            </a>
          </li>
        </ul>
      </div>
    </footer>
  );
}
