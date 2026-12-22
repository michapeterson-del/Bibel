import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // "prompt" statt "autoUpdate": auf iOS fuehrt ein automatischer,
      // ungefragter location.reload() nach einem Service-Worker-Update in
      // einer als Home-Bildschirm-App installierten PWA (standalone
      // WKWebView) zuverlaessig zu einem leeren weissen Bildschirm beim
      // naechsten Oeffnen. Mit "prompt" + injectRegister: false wird der
      // Reload stattdessen per Button-Tap (echte Nutzer-Geste) ausgeloest,
      // siehe src/components/UpdatePrompt.tsx.
      registerType: "prompt",
      injectRegister: false,
      includeAssets: ["favicon.svg", "icons.svg"],
      manifest: {
        name: "Bibel",
        short_name: "Bibel",
        description: "Bibel lesen, verstehen und erforschen mit KI-gestütztem Chat.",
        theme_color: "#2E0D16",
        background_color: "#2E0D16",
        display: "standalone",
        start_url: ".",
        scope: ".",
        icons: [
          { src: "favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
          { src: "favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
        ],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 30 * 1024 * 1024,
        globPatterns: ["**/*.{js,css,html,svg,wasm}"],
        // Push-Benachrichtigungen (Freunde-Space): eigene, schlanke Datei statt
        // generateSW aufzugeben - siehe public/push-sw.js.
        importScripts: ["push-sw.js"],
        runtimeCaching: [
          {
            urlPattern: /\/bible-data\/bible\.db$/,
            handler: "CacheFirst",
            options: {
              cacheName: "bible-db",
              expiration: { maxEntries: 1, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: /\/bible-data\/querverweise\/[A-Z0-9]+\.json$/,
            handler: "CacheFirst",
            options: {
              cacheName: "querverweise",
              expiration: { maxEntries: 70, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: /\/sqljs\/.*\.wasm$/,
            handler: "CacheFirst",
            options: { cacheName: "sqljs-wasm" },
          },
        ],
      },
    }),
  ],
});
