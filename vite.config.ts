import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string };
let sha = "dev";
try {
  sha = execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim();
} catch {
  sha = "dev";
}

export default defineConfig({
  base: "/Wardrobe/",
  define: {
    __APP_VERSION__: JSON.stringify(`${pkg.version}+${sha}`),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: null,
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      includeAssets: ["favicon-32.png", "apple-touch-icon.png"],
      manifest: {
        name: "Outfits",
        short_name: "Outfits",
        description: "Outfits, recipes, and the rest of the house.",
        lang: "en-GB",
        theme_color: "#1b2433",
        background_color: "#efe6d8",
        display: "standalone",
        start_url: "/Wardrobe/",
        scope: "/Wardrobe/",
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
  test: {
    environment: "node",
    // Shopping insights exceeds the 5s default on GitHub-hosted runners.
    // 20s matches the slow outfit and generate cases.
    testTimeout: 20000,
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "danielle/src/**/*.test.ts"],
  },
});
