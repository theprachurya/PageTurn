import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  preload: true,
  display: "swap",
});

const jakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  preload: true,
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  preload: false,
  display: "swap",
});

export const metadata: Metadata = {
  title: "PageTurn | Personal EPUB Reading Studio",
  description:
    "Read EPUBs across devices with offline caching, tactile shelves, highlights, bookmarks, and a living commonplace book.",
  keywords: ["e-reader", "epub", "reading", "books", "marginalia", "offline reader"],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f1e7" },
    { media: "(prefers-color-scheme: dark)", color: "#12100e" },
  ],
};

const COLOR_SCHEME_INIT_SCRIPT = `try{var s=localStorage.getItem("color-scheme");if(s==="light"||s==="dark"){document.documentElement.dataset.theme=s;var m=document.querySelector('meta[name="color-scheme"]');if(m)m.content=s;var c=s==="dark"?"#12100e":"#f6f1e7";var tc=document.querySelector('meta[name="theme-color"][data-pt-theme-override]')||document.querySelector('meta[name="theme-color"]:not([media])');if(!tc){tc=document.createElement("meta");tc.name="theme-color";tc.setAttribute("data-pt-theme-override","true");var first=document.querySelector('meta[name="theme-color"]');if(first&&first.parentNode){first.parentNode.insertBefore(tc,first);}else{document.head.appendChild(tc);}}tc.content=c;}}catch(e){}`;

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
      <body className="min-h-full flex flex-col bg-[var(--paper)] text-[var(--ink-1)] selection:bg-[var(--accent)] selection:text-[var(--accent-ink)]">
        {children}
      </body>
    </html>
  );
}
