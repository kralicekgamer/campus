import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const port = Number(process.env.PORT) || 3000;
const root = dirname(fileURLToPath(import.meta.url));

function mapSeedPreview() {
  return {
    name: "map-seed-preview",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const url = new URL(request.url ?? "/", "http://localhost");
        if (url.pathname !== "/__map-preview/generate") return next();
        if (request.method !== "GET") {
          response.writeHead(405, { "Content-Type": "application/json" });
          return response.end(JSON.stringify({ error: "Použijte GET." }));
        }

        const seed = Number(url.searchParams.get("seed"));
        if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
          response.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
          return response.end(JSON.stringify({ error: "Seed musí být celé číslo od 0 do 4294967295." }));
        }

        const tempDir = mkdtempSync(join(tmpdir(), "campus-map-seed-"));
        const outputFile = join(tempDir, "map.json");
        try {
          execFileSync(
            process.execPath,
            [resolve(root, "src/map/data/generate.mjs"), String(seed), outputFile],
            { timeout: 90000 },
          );
          response.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          response.end(readFileSync(outputFile, "utf8"));
        } catch (error) {
          response.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
          response.end(JSON.stringify({ error: error.stderr?.toString() || error.message }));
        } finally {
          rmSync(tempDir, { recursive: true, force: true });
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), mapSeedPreview()],
  server: {
    host: true,
    port,
    proxy: process.env.API_PROXY_TARGET
      ? { "/api": { target: process.env.API_PROXY_TARGET, changeOrigin: false } }
      : undefined,
  },
});
