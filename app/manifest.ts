import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kitaab Calling",
    short_name: "Kitaab",
    description: "Tell your book what you remember. Two days later, it calls you back.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f4ec",
    theme_color: "#17603f",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
