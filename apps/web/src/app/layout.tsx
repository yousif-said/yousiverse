import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Fraunces, Geist_Mono, Hanken_Grotesk } from "next/font/google";
import { Providers } from "@/components/providers";
import { AppShell } from "@/components/shell/app-shell";

const displayFont = Fraunces({
  subsets: ["latin"],
  axes: ["opsz"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
});

const bodyFont = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-hanken",
});

const monoFont = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://yousiverse.com"),
  title: { default: "Yousiverse", template: "%s · Yousiverse" },
  description: "Your movies, shows, games, and books in one place",
  icons: {
    apple: "/apple-icon",
    icon: [
      { url: "/icon.svg", type: "image/svg+xml", sizes: "any" },
      { url: "/icons/logo-96.png", type: "image/png", sizes: "96x96" },
      { url: "/icons/logo-192.png", type: "image/png", sizes: "192x192" },
    ],
  },
  openGraph: { siteName: "Yousiverse", images: ["/preview"] },
  twitter: { card: "summary_large_image", images: ["/preview"] },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${displayFont.variable} ${bodyFont.variable} ${monoFont.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://covers.openlibrary.org" />
      </head>
      <body>
        <Providers>
          <a href="#main" className="skip">
            Skip to content
          </a>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
