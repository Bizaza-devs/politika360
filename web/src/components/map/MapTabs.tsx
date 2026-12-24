import Link from "next/link";

/** The two maps of the "Térkép" page. */
export function MapTabs({ current }: { current: "world" | "europe" }) {
  const tabs = [["world", "/terkep/", "A világ"], ["europe", "/terkep/europa/", "Európa"]] as const;
  return (
    <nav aria-label="Térképek" className="inline-flex rounded-full border border-line bg-surface p-1 font-head text-[15px] font-bold">
      {tabs.map(([id, href, label]) => (
        <Link key={id} href={href} aria-current={id === current ? "page" : undefined} className="rounded-full px-5 py-2 text-ink-soft hover:text-ink aria-[current=page]:bg-white aria-[current=page]:text-[#10172c]">
          {label}
        </Link>
      ))}
    </nav>
  );
}
