// Every feed the pipeline reads, in three groups that the site shows separately.
// Only headline, link, outlet and time are stored and shown; feed text is AI input only.
//
// hu:    13 Hungarian outlets from both sides of Hungarian politics plus centre, economic and
//        international outlets (checked 2026-12-03). Never labelled politically on the site.
//        Telex answers GitHub's datacenter IPs with HTTP 403 (Cloudflare bot protection); it works
//        from ordinary connections. We do not work around that; it is reported as a failed outlet.
// eu:    official press releases of the EU institutions.
// world: major international outlets with public RSS feeds published for syndication.
export const OUTLETS = [
  { group: "hu", id: "telex", name: "Telex", home: "https://telex.hu", url: "https://telex.hu/rss" },
  { group: "hu", id: "444", name: "444", home: "https://444.hu", url: "https://444.hu/feed" },
  { group: "hu", id: "hvg", name: "HVG", home: "https://hvg.hu", url: "https://hvg.hu/rss/itthon" },
  { group: "hu", id: "24hu", name: "24.hu", home: "https://24.hu", url: "https://24.hu/feed" },
  { group: "hu", id: "klubradio", name: "Klubrádió", home: "https://www.klubradio.hu", url: "https://www.klubradio.hu/rss" },
  { group: "hu", id: "magyarnemzet", name: "Magyar Nemzet", home: "https://magyarnemzet.hu", url: "https://magyarnemzet.hu/feed" },
  { group: "hu", id: "magyarhirlap", name: "Magyar Hírlap", home: "https://www.magyarhirlap.hu", url: "https://www.magyarhirlap.hu/rss" },
  { group: "hu", id: "origo", name: "Origo", home: "https://www.origo.hu", url: "https://api.origo.hu/publicapi/hu/rss/origo/articles" },
  { group: "hu", id: "vg", name: "Világ\u00adgazdaság", home: "https://www.vg.hu", url: "https://www.vg.hu/feed" }, // soft hyphen for narrow cells
  { group: "hu", id: "index", name: "Index", home: "https://index.hu", url: "https://index.hu/belfold/rss" },
  { group: "hu", id: "portfolio", name: "Portfolio", home: "https://www.portfolio.hu", url: "https://www.portfolio.hu/rss/all.xml" },
  { group: "hu", id: "hang", name: "Magyar Hang", home: "https://hang.hu", url: "https://hang.hu/feed" },
  { group: "hu", id: "euronews", name: "Euronews", home: "https://hu.euronews.com", url: "https://hu.euronews.com/rss" },

  { group: "eu", id: "europarl", name: "Európai Parlament", home: "https://www.europarl.europa.eu/news/hu", url: "https://www.europarl.europa.eu/rss/doc/press-releases/en.xml" },
  { group: "eu", id: "consilium", name: "Az EU Tanácsa", home: "https://www.consilium.europa.eu/hu/", url: "https://www.consilium.europa.eu/en/rss/pressreleases.ashx" },
  { group: "eu", id: "commission", name: "Európai Bizottság", home: "https://ec.europa.eu/commission/presscorner/home/hu", url: "https://ec.europa.eu/commission/presscorner/api/rss?language=en" },

  { group: "world", id: "bbc", name: "BBC", home: "https://www.bbc.com/news/world", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
  { group: "world", id: "guardian", name: "The Guardian", home: "https://www.theguardian.com/world", url: "https://www.theguardian.com/world/rss" },
  { group: "world", id: "dw", name: "DW", home: "https://www.dw.com/en/world", url: "https://rss.dw.com/rdf/rss-en-world" },
  { group: "world", id: "france24", name: "France 24", home: "https://www.france24.com/en/", url: "https://www.france24.com/en/rss" },
];

/** Per group: stories kept, how many of the top ones can get AI text, share of AI calls per run, minimum sources. */
// minReports: a story is only written out once this many sources cover it. Several outlets give the
// AI more facts and more than one framing; an EU press release is itself the official primary source.
export const GROUPS = {
  hu: { maxStories: 60, aiTop: 20, weight: 2, minReports: 3 },
  eu: { maxStories: 20, aiTop: 6, weight: 1, minReports: 1 },
  world: { maxStories: 30, aiTop: 8, weight: 1, minReports: 2 },
};
