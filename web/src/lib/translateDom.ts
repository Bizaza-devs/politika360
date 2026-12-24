// Puts the interface into the reader's language without touching the components: every text on the page that is in the
// dictionary (public/i18n/<lang>.json, Hungarian -> translation) is swapped in place. Only the value of a text node
// changes, never the tree, so React keeps working; new or changed nodes are picked up by a MutationObserver.

export type Dictionary = Record<string, string>;
const ATTRS = ["aria-label", "placeholder", "title"];
const MONTHS = ["január", "február", "március", "április", "május", "június", "július", "augusztus", "szeptember", "október", "november", "december"];
const DATE = new RegExp(`(?:(\\d{4})\\. )?(${MONTHS.join("|")}) (\\d{1,2})\\.(?: (\\d{1,2}:\\d{2}))?`, "g");

/** Translates one text, or returns null when the dictionary does not know it. Numbers are placeholders ("#"). */
export function translate(text: string, dict: Dictionary, lang: string): string | null {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(text)!;
  const core = m[2].replace(/\s+/g, " ");
  if (!core) return null;
  // "Miniszterelnök" at the start of a line is the same text as "miniszterelnök".
  let out: string | undefined = dict[core] ?? dict[core[0].toLocaleLowerCase("hu") + core.slice(1)];
  if (out === undefined && /\d/.test(core)) {
    const nums: string[] = [];
    const hit = dict[core.replace(/\d+/g, (n) => (nums.push(n), "#"))];
    if (hit !== undefined) out = hit.replace(/#/g, () => nums.shift() ?? "");
  }
  if (out === undefined) {
    // A date on its own, or a known phrase around one ("Frissítve: december 24. 10:50.").
    const dates: string[] = [];
    const frame = core.replace(DATE, (_, y, mo, d, t) => {
      const date = new Date(Date.UTC(y ? Number(y) : 2026, MONTHS.indexOf(mo), Number(d)));
      dates.push(new Intl.DateTimeFormat(lang, { ...(y ? { year: "numeric" as const } : {}), month: "long", day: "numeric", timeZone: "UTC" }).format(date) + (t ? `, ${t}` : ""));
      return "@";
    });
    if (dates.length) {
      const hit = frame === "@" ? "@" : dict[frame];
      if (hit !== undefined) out = hit.replace(/@/g, () => dates.shift() ?? "");
    }
  }
  return out === undefined ? null : m[1] + out + m[3];
}

/** Starts translating `root`; the returned function stops it and puts the original texts back. */
export function translatePage(root: HTMLElement, dict: Dictionary, lang: string) {
  const texts = new Map<Text, { src: string; out: string }>();
  const attrs = new Map<Element, Map<string, { src: string; out: string }>>();
  const skip = (el: Element | null) => !el || !!el.closest("script, style, textarea, [lang]:not(html), [data-keep-text]");

  const doText = (n: Text) => {
    const seen = texts.get(n);
    if (seen && n.data === seen.out) return;
    if (skip(n.parentElement)) return;
    const out = translate(n.data, dict, lang);
    if (out === null || out === n.data) return void texts.delete(n);
    texts.set(n, { src: n.data, out });
    n.data = out;
  };
  const doAttr = (el: Element, name: string) => {
    const value = el.getAttribute(name);
    const seen = attrs.get(el)?.get(name);
    if (!value || value === seen?.out || skip(el)) return;
    const out = translate(value, dict, lang);
    if (out === null || out === value) return;
    if (!attrs.has(el)) attrs.set(el, new Map());
    attrs.get(el)!.set(name, { src: value, out });
    el.setAttribute(name, out);
  };
  const walk = (node: Node) => {
    if (node instanceof Text) return doText(node);
    if (!(node instanceof Element)) return;
    const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n: Node | null = node; n; n = w.nextNode()) {
      if (n instanceof Text) doText(n);
      else if (n instanceof Element) for (const a of ATTRS) if (n.hasAttribute(a)) doAttr(n, a);
    }
  };

  walk(root);
  const observer = new MutationObserver((list) => {
    for (const r of list) {
      if (r.type === "characterData") doText(r.target as Text);
      else if (r.type === "attributes") doAttr(r.target as Element, r.attributeName!);
      else r.addedNodes.forEach(walk);
    }
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  return () => {
    observer.disconnect();
    for (const [n, { src, out }] of texts) if (n.data === out) n.data = src;
    for (const [el, byName] of attrs) for (const [name, { src, out }] of byName) if (el.getAttribute(name) === out) el.setAttribute(name, src);
  };
}
