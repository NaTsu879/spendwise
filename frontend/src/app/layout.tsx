import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Newsreader, Noto_Sans_Bengali } from "next/font/google";

import { Providers } from "@/components/providers";

import "./globals.css";

const plex = IBM_Plex_Sans({ subsets: ["latin"], variable: "--font-plex", weight: ["400", "500", "600"] });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], variable: "--font-plex-mono", weight: ["400", "500"] });
const newsreader = Newsreader({ subsets: ["latin"], variable: "--font-newsreader", style: ["normal", "italic"] });
// None of the fonts above has a taka sign (৳). This one only covers the Bengali block (unicode-range),
// so the browser downloads it just for ৳ instead of showing a missing-glyph box.
const bengali = Noto_Sans_Bengali({ subsets: ["bengali"], variable: "--font-bengali", weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: { default: "SpendWise: personal expense tracker", template: "%s · SpendWise" },
  description: "Track income and expenses in BDT, set monthly budgets and see where your money goes.",
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f2e9" },
    { media: "(prefers-color-scheme: dark)", color: "#16181c" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${plex.variable} ${plexMono.variable} ${newsreader.variable} ${bengali.variable} font-sans`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
