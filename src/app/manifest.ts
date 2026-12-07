import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PageTurn",
    short_name: "PageTurn",
    description:
      "A personal web-based EPUB reading studio with offline caching, annotations, and reading rhythm analytics.",
    start_url: "/shelf",
    display: "standalone",
    background_color: "#FAF8F5",
    theme_color: "#9E3B2E",
    orientation: "any",
    categories: ["books", "education", "productivity"],
    icons: [
      {
        src: "/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
