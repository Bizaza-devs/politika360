import Link from "next/link";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="bg-navy-950 text-navy-300">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo tone="light" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed">
            Nem mondjuk meg, kire szavazz. Megmutatjuk, miről szól. Iskolai projekt, 2026. Nem kapcsolódik
            semmilyen párthoz, és nem fogad el pártpénzt.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">Oldalak</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className="hover:text-white" href="/#modszertan">Módszertan</Link></li>
            <li><Link className="hover:text-white" href="/iskolaknak/">Iskoláknak</Link></li>
            <li><Link className="hover:text-white" href="/#gyik">GYIK</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">Átláthatóság</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <a className="hover:text-white" href="https://github.com/Bizaza-devs/politika360" rel="noopener">
                Nyílt forráskód és tartalom (GitHub)
              </a>
            </li>
            <li>
              <a
                className="hover:text-white"
                href="https://github.com/Bizaza-devs/politika360/tree/main/content/topics"
                rel="noopener"
              >
                Minden témakártya forrásokkal
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-navy-800 py-5 text-center text-xs text-navy-500">
        © 2026 Politika360 · prototípus
      </div>
    </footer>
  );
}
