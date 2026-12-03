// The 13 outlets the site shows. Selection rule: outlets from both sides of Hungarian politics plus
// centre, economic and international outlets, each with a working public RSS feed (checked 2026-12-03).
// The site never labels them politically. Only headline, link, outlet and time are stored.
export const OUTLETS = [
  { id: "telex", name: "Telex", home: "https://telex.hu", url: "https://telex.hu/rss" },
  { id: "444", name: "444", home: "https://444.hu", url: "https://444.hu/feed" },
  { id: "hvg", name: "HVG", home: "https://hvg.hu", url: "https://hvg.hu/rss/itthon" },
  { id: "24hu", name: "24.hu", home: "https://24.hu", url: "https://24.hu/feed" },
  { id: "klubradio", name: "Klubrádió", home: "https://www.klubradio.hu", url: "https://www.klubradio.hu/rss" },
  { id: "magyarnemzet", name: "Magyar Nemzet", home: "https://magyarnemzet.hu", url: "https://magyarnemzet.hu/feed" },
  { id: "magyarhirlap", name: "Magyar Hírlap", home: "https://www.magyarhirlap.hu", url: "https://www.magyarhirlap.hu/rss" },
  { id: "origo", name: "Origo", home: "https://www.origo.hu", url: "https://api.origo.hu/publicapi/hu/rss/origo/articles" },
  { id: "vg", name: "Világ\u00adgazdaság", home: "https://www.vg.hu", url: "https://www.vg.hu/feed" }, // soft hyphen for narrow cells
  { id: "index", name: "Index", home: "https://index.hu", url: "https://index.hu/belfold/rss" },
  { id: "portfolio", name: "Portfolio", home: "https://www.portfolio.hu", url: "https://www.portfolio.hu/rss/all.xml" },
  { id: "hang", name: "Magyar Hang", home: "https://hang.hu", url: "https://hang.hu/feed" },
  { id: "euronews", name: "Euronews", home: "https://hu.euronews.com", url: "https://hu.euronews.com/rss" },
];
