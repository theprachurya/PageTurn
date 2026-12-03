import type { Metadata } from "next";
import { JetBrains_Mono, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

const jakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "PageTurn | Personal EPUB Reading Studio",
  description:
    "Read EPUBs across devices with offline caching, tactile shelves, highlights, bookmarks, and reading rhythm insights.",
  keywords: ["e-reader", "epub", "reading", "books", "marginalia", "offline reader"],
};

const COLOR_SCHEME_INIT_SCRIPT = `try{var m=document.querySelector('meta[name="color-scheme"]');var s=localStorage.getItem("color-scheme");if(m&&(s==="light"||s==="dark")){m.content=s;}}catch(e){}`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${newsreader.variable} ${jakartaSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-[var(--pt-bg)] text-[var(--pt-ink)] selection:bg-[var(--pt-accent)] selection:text-[var(--pt-accent-ink)]">
        {children}
      </body>
    </html>
  );
}
