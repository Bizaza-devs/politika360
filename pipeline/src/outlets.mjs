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
  { group: "world", id: "nyt", name: "The New York Times", home: "https://www.nytimes.com/section/world", url: "https://rss.nytimes.com/services/xml/rss/nyt/World.xml" },
  { group: "world", id: "washpost", name: "The Washington Post", home: "https://www.washingtonpost.com/world/", url: "https://feeds.washingtonpost.com/rss/world" },
  { group: "world", id: "wsj", name: "The Wall Street Journal", home: "https://www.wsj.com/world", url: "https://feeds.a.dj.com/rss/RSSWorldNews.xml" },
  { group: "world", id: "ft", name: "Financial Times", home: "https://www.ft.com/world", url: "https://www.ft.com/world?format=rss" },
  { group: "world", id: "economist", name: "The Economist", home: "https://www.economist.com", url: "https://www.economist.com/international/rss.xml" },
  { group: "world", id: "bloomberg", name: "Bloomberg", home: "https://www.bloomberg.com/politics", url: "https://feeds.bloomberg.com/politics/news.rss" },
  { group: "world", id: "aljazeera", name: "Al Jazeera", home: "https://www.aljazeera.com", url: "https://www.aljazeera.com/xml/rss/all.xml" },
  { group: "world", id: "cnn", name: "CNN", home: "https://edition.cnn.com/world", url: "http://rss.cnn.com/rss/edition_world.rss" },
  { group: "world", id: "npr", name: "NPR", home: "https://www.npr.org/sections/world/", url: "https://feeds.npr.org/1004/rss.xml" },
  { group: "world", id: "cbs", name: "CBS News", home: "https://www.cbsnews.com/world/", url: "https://www.cbsnews.com/latest/rss/world" },
  { group: "world", id: "nbc", name: "NBC News", home: "https://www.nbcnews.com/world", url: "https://feeds.nbcnews.com/nbcnews/public/world" },
  { group: "world", id: "abcnews", name: "ABC News", home: "https://abcnews.go.com/International", url: "https://abcnews.go.com/abcnews/internationalheadlines" },
  { group: "world", id: "fox", name: "Fox News", home: "https://www.foxnews.com/world", url: "https://moxie.foxnews.com/google-publisher/world.xml" },
  { group: "world", id: "time", name: "TIME", home: "https://time.com", url: "https://time.com/feed/" },
  { group: "world", id: "politicoeu", name: "Politico Europe", home: "https://www.politico.eu", url: "https://www.politico.eu/feed/" },
  { group: "world", id: "politico", name: "Politico", home: "https://www.politico.com", url: "https://rss.politico.com/politics-news.xml" },
  { group: "world", id: "axios", name: "Axios", home: "https://www.axios.com", url: "https://api.axios.com/feed/" },
  { group: "world", id: "thehill", name: "The Hill", home: "https://thehill.com", url: "https://thehill.com/homenews/feed/" },
  { group: "world", id: "sky", name: "Sky News", home: "https://news.sky.com/world", url: "https://feeds.skynews.com/feeds/rss/world.xml" },
  { group: "world", id: "independent", name: "The Independent", home: "https://www.independent.co.uk/news/world", url: "https://www.independent.co.uk/news/world/rss" },
  { group: "world", id: "telegraph", name: "The Telegraph", home: "https://www.telegraph.co.uk/world-news/", url: "https://www.telegraph.co.uk/world-news/rss.xml" },
  { group: "world", id: "lemonde", name: "Le Monde (angolul)", home: "https://www.lemonde.fr/en/", url: "https://www.lemonde.fr/en/rss/une.xml" },
  { group: "world", id: "elpais", name: "El País (angolul)", home: "https://english.elpais.com", url: "https://feeds.elpais.com/mrss-s/pages/ep/site/english.elpais.com/portada" },
  { group: "world", id: "spiegel", name: "Der Spiegel (angolul)", home: "https://www.spiegel.de/international/", url: "https://www.spiegel.de/international/index.rss" },
  { group: "world", id: "euronewsen", name: "Euronews (angolul)", home: "https://www.euronews.com", url: "https://www.euronews.com/rss?level=theme&name=news" },
  { group: "world", id: "euractiv", name: "Euractiv", home: "https://www.euractiv.com", url: "https://www.euractiv.com/feed/" },
  { group: "world", id: "euobserver", name: "EUobserver", home: "https://euobserver.com", url: "https://euobserver.com/rss" },
  { group: "world", id: "cbc", name: "CBC", home: "https://www.cbc.ca/news/world", url: "https://www.cbc.ca/webfeed/rss/rss-world" },
  { group: "world", id: "abcau", name: "ABC (Ausztrália)", home: "https://www.abc.net.au/news/world", url: "https://www.abc.net.au/news/feed/51120/rss.xml" },
  { group: "world", id: "japantimes", name: "The Japan Times", home: "https://www.japantimes.co.jp", url: "https://www.japantimes.co.jp/feed/" },
  { group: "world", id: "nhk", name: "NHK World", home: "https://www3.nhk.or.jp/nhkworld/", url: "https://www3.nhk.or.jp/rss/news/cat6.xml" },
  { group: "world", id: "scmp", name: "South China Morning Post", home: "https://www.scmp.com", url: "https://www.scmp.com/rss/91/feed" },
  { group: "world", id: "hindu", name: "The Hindu", home: "https://www.thehindu.com/news/international/", url: "https://www.thehindu.com/news/international/feeder/default.rss" },
  { group: "world", id: "timesofisrael", name: "The Times of Israel", home: "https://www.timesofisrael.com", url: "https://www.timesofisrael.com/feed/" },
  { group: "world", id: "haaretz", name: "Haaretz", home: "https://www.haaretz.com", url: "https://www.haaretz.com/srv/haaretz-latest-headlines" },
  { group: "world", id: "kyivindependent", name: "Kyiv Independent", home: "https://kyivindependent.com", url: "https://kyivindependent.com/news-archive/rss/" },
  { group: "world", id: "rferl", name: "RFE/RL", home: "https://www.rferl.org", url: "https://www.rferl.org/api/zrqiteuuir" },
  { group: "world", id: "foreignpolicy", name: "Foreign Policy", home: "https://foreignpolicy.com", url: "https://foreignpolicy.com/feed/" },
  { group: "world", id: "unnews", name: "ENSZ Hírek", home: "https://news.un.org/en/", url: "https://news.un.org/feed/subscribe/en/news/all/rss.xml" },
  { group: "world", id: "africanews", name: "Africanews", home: "https://www.africanews.com", url: "https://www.africanews.com/feed/rss" },
  { group: "world", id: "allafrica", name: "AllAfrica", home: "https://allafrica.com", url: "https://allafrica.com/tools/headlines/rdf/latest/headlines.rdf" },
  { group: "world", id: "mercopress", name: "MercoPress", home: "https://en.mercopress.com", url: "https://en.mercopress.com/rss/" },
];

/** Per group: stories kept, how many of the top ones can get AI text, share of AI calls per run, minimum sources. */
// minReports: a story is only written out once this many sources cover it. Several outlets give the
// AI more facts and more than one framing; an EU press release is itself the official primary source.
export const GROUPS = {
  hu: { maxStories: 60, aiTop: 20, weight: 2, minReports: 3 },
  eu: { maxStories: 20, aiTop: 6, weight: 1, minReports: 1 },
  world: { maxStories: 30, aiTop: 8, weight: 1, minReports: 2 },
};
