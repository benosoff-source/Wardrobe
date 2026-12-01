import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  root: "danielle",
  publicDir: "../public",
  base: "/Wardrobe/danielle/",
  build: {
    outDir: "../dist/danielle",
    emptyOutDir: true,
  },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: null,
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      manifest: {
        name: "Clothes",
        short_name: "Clothes",
        description: "Your own clothes, on your phone.",
        lang: "en-GB",
        theme_color: "#efe6d8",
        background_color: "#efe6d8",
        display: "standalone",
        start_url: "/Wardrobe/danielle/",
        scope: "/Wardrobe/danielle/",
        icons: [
          { src: "pwa-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "pwa-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "pwa-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      injectManifest: {
        globPatterns: ["**/*.{js,css,ico,png,svg,woff2}"],
      },
    }),
  ],
});
