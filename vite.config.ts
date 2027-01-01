import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
export default defineConfig({
  cacheDir: process.env.AGRO_BROWSER_TEST
    ? "node_modules/.vite-integration"
    : process.env.VITE_API_MODE === "mock"
      ? "node_modules/.vite-fixtures"
      : "node_modules/.vite",
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: "urdu", test: /[\\/]src[\\/]locales[\\/]ur[\\/]/ }],
        },
      },
    },
  },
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
  server: {
    host: "localhost",
    watch: { ignored: ["**/backend/**", "**/test-results/**"] },
    fs: {
      deny: [
        "**/.env",
        "**/.env.*",
        "**/*.{crt,pem,key}",
        "**/.git/**",
        "**/backend/**",
      ],
    },
  },
});
