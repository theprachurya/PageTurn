import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PageTurn",
    short_name: "PageTurn",
    description:
      "A personal web-based EPUB reading studio with offline caching, annotations, and reading rhythm analytics.",
    start_url: "/shelf",
    display: "standalone",
    background_color: "#f6f1e7",
    theme_color: "#b24327",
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
