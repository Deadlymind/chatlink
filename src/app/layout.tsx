import type { Metadata, Viewport } from "next";
import { M_PLUS_Rounded_1c } from "next/font/google";
import { DesignArrives } from "@/design/arrive";
import { Arrive } from "@/kit/Arrive";
import { site } from "@/lib/site";
import { Footer } from "@/shell/footer";
import { Shell } from "@/shell/shell";
import { LanguageRuntime } from "./language";
import "./globals.css";

// Asked for one by one: in a list with both, every slice of the second one would be loaded before anything is shown.
const regular = M_PLUS_Rounded_1c({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-rounded" });
const heavy = M_PLUS_Rounded_1c({ weight: "800", subsets: ["latin"], display: "swap", variable: "--font-heavy" });

const card = { url: "/social/en.png", width: 1200, height: 630 };

export const metadata: Metadata = {
  metadataBase: new URL(site.address),
  title: { default: site.title, template: `%s | ${site.name}` },
  description: site.description,
  applicationName: site.name,
  alternates: { canonical: "/" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml", sizes: "any" }], apple: "/icons/apple.png" },
  openGraph: { type: "website", url: "/", siteName: site.name, title: site.title, description: site.description, images: [card] },
  twitter: { card: "summary_large_image", title: site.title, description: site.description, images: [card.url] },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#d8f3e3" },
    { media: "(prefers-color-scheme: dark)", color: "#0b2119" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${regular.variable} ${heavy.variable}`}>
      <head>
        <DesignArrives here="new" />
      </head>
      <body>
        <Arrive />
        <Shell>
          {children}
          <Footer />
        </Shell>
        <LanguageRuntime />
      </body>
    </html>
  );
}
