import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
export default defineConfig({
  plugins: [
    react({ jsxImportSource: "@agro/i18n" }),
    {
      name: "agro-offline-shell",
      generateBundle(_, bundle) {
        const assets = [
          "/",
          "/index.html",
          "/icon.svg",
          "/manifest.webmanifest",
          "/icon-192.png",
          "/icon-512.png",
          "/images/hero-field.jpg",
          "/images/soil-demo.jpg",
          "/images/cotton-demo.jpg",
          "/images/rice-demo.jpg",
          "/images/sugarcane-demo.jpg",
          "/images/leaf-demo.jpg",
          "/images/wheat.jpg",
          "/images/farmer.jpg",
          "/fonts/NotoNaskhArabic-Regular.ttf",
          ...Object.keys(bundle)
            .filter((k) => /\.(js|css)$/.test(k))
            .map((k) => "/" + k),
        ];
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source:
            `self.__AGRO_ASSETS__=${JSON.stringify(assets)};\n` +
            readFileSync(
              fileURLToPath(new URL("./public/sw.js", import.meta.url)),
              "utf8",
            ),
        });
      },
    },
  ],
  resolve: {
    alias: {
      "@agro/i18n": fileURLToPath(new URL("./src/i18n", import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: ["@agro/i18n/jsx-runtime", "@agro/i18n/jsx-dev-runtime"],
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/tests/setup.ts",
    exclude: ["e2e/**", "node_modules/**"],
  },
  server: { host: "0.0.0.0" },
});
