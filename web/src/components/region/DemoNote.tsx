/** Says plainly which part of the site is still a demo: the news of countries other than Hungary. */
export function DemoNote({ className = "" }: { className?: string }) {
  return (
    <p data-demo-note className={`flex items-start gap-2.5 font-head text-[14px] leading-snug ${className}`}>
      <DemoTag />
      <span>A magyar hírek egész nap frissülnek. A többi ország hírei naponta egyszer, és még nem mindet fordítottuk le.</span>
    </p>
  );
}

export function DemoTag() {
  return <span className="shrink-0 rounded-full border border-current px-2 py-px font-head text-[12.5px] font-bold">Demó</span>;
}
