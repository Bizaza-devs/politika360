import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"] });
const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
});

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const metadata: Metadata = {
  metadataBase: new URL("https://bizaza-devs.github.io"),
  title: "Politika360 – Nem mondjuk meg, kire szavazz.",
  description:
    "AI-alapú app 16–25 éveseknek: a magyar és az európai politika röviden, vizuálisan és minden oldalról. Forrással, pártatlanul.",
  icons: { icon: `${base}/logo-mark.svg` },
  openGraph: {
    title: "Politika360",
    description: "Nem mondjuk meg, kire szavazz. Megmutatjuk, miről szól.",
    locale: "hu_HU",
    type: "website",
    images: [`${base}/og.png`],
  },
};

export const viewport: Viewport = { themeColor: "#0b1f3a" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="hu" className={`${inter.variable} ${spaceGrotesk.variable} h-full`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
