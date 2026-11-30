import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Inter, Caveat } from "next/font/google";
import Script from "next/script";
import "./globals.css";

const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-instrument", display: "swap" });
const sans = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const hand = Caveat({ subsets: ["latin"], weight: "600", variable: "--font-caveat", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: "Flintolabs — The pre-college AI residency",
  description: "Students build real products with AI, alongside industry mentors.",
  icons: { icon: "/brand/icon.png" },
  robots: { index: false, follow: false }, // outbound-campaign funnels: keep out of search
};
export const viewport: Viewport = { themeColor: "#fbf8f3", width: "device-width", initialScale: 1 };

const GTM = process.env.NEXT_PUBLIC_GTM_ID;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${hand.variable}`}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded focus:bg-ink focus:px-3 focus:py-2 focus:text-white">Skip to content</a>
        {children}
        {GTM && (
          <Script id="gtm" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];(function(w,d,s,l,i){w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM}');`}</Script>
        )}
      </body>
    </html>
  );
}
