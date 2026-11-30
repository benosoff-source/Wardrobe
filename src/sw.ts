/// <reference lib="webworker" />
import { clientsClaim } from "workbox-core";
import { ExpirationPlugin } from "workbox-expiration";
import { cleanupOutdatedCaches, precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { NetworkFirst } from "workbox-strategies";

declare let self: ServiceWorkerGlobalScope;

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();

const precache = self.__WB_MANIFEST.filter((entry) => {
  const url = typeof entry === "string" ? entry : entry.url;
  return !url.endsWith("manifest.webmanifest") && !url.endsWith("index.html");
});
precacheAndRoute(precache);

const pages = new NetworkFirst({
  cacheName: "pages",
  networkTimeoutSeconds: 3,
  plugins: [new ExpirationPlugin({ maxEntries: 4, maxAgeSeconds: 24 * 60 * 60 })],
});

registerRoute(({ request, url }) => request.mode === "navigate" || url.pathname.endsWith("index.html"), pages);
registerRoute(
  ({ url }) => url.pathname.endsWith("manifest.webmanifest"),
  new NetworkFirst({
    cacheName: "manifest",
    networkTimeoutSeconds: 3,
    plugins: [new ExpirationPlugin({ maxEntries: 2, maxAgeSeconds: 24 * 60 * 60 })],
  }),
);
