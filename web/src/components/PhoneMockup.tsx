import type { Topic } from "@/lib/content";
import { LogoMark } from "./Logo";

/** Phone frame with a swipeable-looking card stack, built from real topic content. */
export function PhoneMockup({ front, back }: { front: Topic; back: Topic[] }) {
  return (
    <div className="relative mx-auto w-[280px] sm:w-[300px]" aria-hidden="true">
      <div className="relative rounded-[44px] bg-navy-950 p-3 shadow-2xl ring-1 ring-white/10">
        <div className="absolute left-1/2 top-3 z-20 h-6 w-24 -translate-x-1/2 rounded-full bg-navy-950" />
        <div className="relative h-[560px] overflow-hidden rounded-[34px] bg-navy-50">
          <div className="flex items-center justify-between px-5 pb-2 pt-10">
            <span className="flex items-center gap-1.5 font-display text-sm font-semibold text-navy-900">
              <LogoMark className="h-5 w-5" /> Ma
            </span>
            <span className="rounded-full bg-coral-100 px-2.5 py-1 text-[11px] font-semibold text-coral-600">🔥 7 nap</span>
          </div>

          <div className="relative mx-4 mt-3 h-[430px]">
            {back.slice(0, 2).map((t, i) => (
              <div
                key={t.slug}
                className="absolute inset-x-0 top-0 h-full rounded-[22px] bg-white p-4 shadow-md ring-1 ring-navy-100"
                style={{ transform: `translateY(${(2 - i) * 10}px) scale(${0.92 + i * 0.04}) rotate(${i === 0 ? -4 : 3}deg)` }}
              >
                <p className="text-[11px] font-semibold text-navy-500">{t.category}</p>
              </div>
            ))}
            <div className="absolute inset-x-0 top-0 flex h-full flex-col rounded-[22px] bg-white p-4 shadow-lg ring-1 ring-navy-100">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-navy-100 px-2 py-0.5 text-[10px] font-semibold text-navy-700">{front.category}</span>
                <span className="flex rounded-full bg-navy-50 p-0.5 text-[9px] font-semibold ring-1 ring-navy-100">
                  <span className="rounded-full bg-navy-900 px-1.5 py-0.5 text-white">30 mp</span>
                  <span className="px-1.5 py-0.5 text-navy-700">2 perc</span>
                  <span className="px-1.5 py-0.5 text-navy-700">Részletes</span>
                </span>
              </div>
              <p className="mt-3 font-display text-[17px] font-semibold leading-snug text-navy-900">{front.title}</p>
              <p className="mt-2 line-clamp-5 text-[12px] leading-relaxed text-navy-700">{front.summary30s}</p>
              <div className="mt-3 rounded-xl border-l-[3px] border-coral-500 bg-coral-100/70 p-2.5">
                <p className="text-[11px] font-semibold text-navy-900">Miért érint ez téged?</p>
                <p className="mt-1 line-clamp-3 text-[11px] leading-snug text-navy-700">{front.whyItMattersToYou[0]}</p>
              </div>
              <div className="mt-auto flex items-center justify-between pt-3 text-[10px] text-navy-500">
                <span>Forrás: {front.sources[0]?.publisher}</span>
                <span className="font-semibold text-navy-900">Kérdezd az AI-t →</span>
              </div>
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-0 flex justify-around border-t border-navy-100 bg-white/90 px-6 py-3 text-[10px] font-medium text-navy-500">
            <span className="text-navy-900">Hírek</span>
            <span>Kvíz</span>
            <span>EU-térkép</span>
            <span>Mentett</span>
          </div>
        </div>
      </div>
    </div>
  );
}
