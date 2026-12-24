import type { Metadata, Viewport } from "next";
// Self-hosted fonts: no request to Google, and the build needs no network.
import "@fontsource-variable/schibsted-grotesk/wght.css";
import "@fontsource-variable/newsreader/wght.css";
import "@fontsource-variable/newsreader/wght-italic.css";
import "./globals.css";
import { Translator } from "@/components/region/Translator";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const metadata: Metadata = {
  metadataBase: new URL("https://bizaza-devs.github.io"),
  title: "Politika360 – a politikai hírek, amiket meg is értesz",
  description:
    "Rövid, tárgyszerű politikai hírek 16–25 éveseknek. Ha valamit nem értesz, jelöld ki, és elmagyarázzuk: példával, ábrával, összefüggéssel. Forrással, pártatlanul.",
  alternates: { types: { "application/rss+xml": `${base}/rss.xml` } },
  icons: { icon: `${base}/logo-mark.svg` },
  openGraph: {
    title: "Politika360",
    description: "Nem mondjuk meg, kire szavazz. Megmutatjuk, miről szól.",
    locale: "hu_HU",
    type: "website",
    images: [`${base}/og.png`],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#111624" },
  ],
};

// Runs before the first paint, so the page never flashes in the wrong theme. The reader's choice wins over the system's.
const THEME = `try{var t=localStorage.getItem("p360-theme");if(t!=="dark"&&t!=="light")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="hu" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
      </head>
      <body className="flex min-h-full flex-col">
        <Translator />
        {children}
      </body>
    </html>
  );
}
