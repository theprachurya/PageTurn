import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/theme/theme-provider";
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
    { media: "(prefers-color-scheme: light)", color: "#FAF8F5" },
    { media: "(prefers-color-scheme: dark)", color: "#121110" },
  ],
};

const COLOR_SCHEME_INIT_SCRIPT = `try{var s=localStorage.getItem("color-scheme");if(s==="light"||s==="dark"||s==="sepia"){document.documentElement.dataset.theme=s;var m=document.querySelector('meta[name="color-scheme"]');if(m)m.content=s==="dark"?"dark":"light";var c=s==="dark"?"#121110":s==="sepia"?"#F4ECD8":"#FAF8F5";var tc=document.querySelector('meta[name="theme-color"][data-pt-theme-override]')||document.querySelector('meta[name="theme-color"]:not([media])');if(!tc){tc=document.createElement("meta");tc.name="theme-color";tc.setAttribute("data-pt-theme-override","true");var first=document.querySelector('meta[name="theme-color"]');if(first&&first.parentNode){first.parentNode.insertBefore(tc,first);}else{document.head.appendChild(tc);}}tc.content=c;}var f=localStorage.getItem("pageturn-ui-font");if(f==="sans"||f==="serif"){document.documentElement.dataset.uiFont=f;}}catch(e){}`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${newsreader.variable} ${jakartaSans.variable} ${jetbrainsMono.variable} min-h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] selection:bg-[var(--accent-primary)] selection:text-[var(--accent-ink)]">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
