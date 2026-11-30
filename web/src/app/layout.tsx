import type { Metadata, Viewport } from "next";
import { Newsreader, Schibsted_Grotesk } from "next/font/google";
import "./globals.css";

const schibsted = Schibsted_Grotesk({ variable: "--font-schibsted", subsets: ["latin", "latin-ext"] });
const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
});

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const metadata: Metadata = {
  metadataBase: new URL("https://bizaza-devs.github.io"),
  title: "Politika360 – a politikai hírek, amiket meg is értesz",
  description:
    "Rövid, tárgyszerű politikai hírek 16–25 éveseknek. Ha valamit nem értesz, jelöld ki, és elmagyarázzuk: példával, ábrával, összefüggéssel. Forrással, pártatlanul.",
  icons: { icon: `${base}/logo-mark.svg` },
  openGraph: {
    title: "Politika360",
    description: "Nem mondjuk meg, kire szavazz. Megmutatjuk, miről szól.",
    locale: "hu_HU",
    type: "website",
    images: [`${base}/og.png`],
  },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="hu" className={`${schibsted.variable} ${newsreader.variable} h-full`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
