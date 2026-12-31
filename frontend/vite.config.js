import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gitStatus } from "./dev/gitStatus.js";

const port = Number(process.env.PORT) || 3000;
const root = dirname(fileURLToPath(import.meta.url));

function localVersion() {
  return {
    name: "local-version",
    async config(_, { command, mode }) {
      if (command !== "build") return;
      const { VITE_GIT_COMMIT } = loadEnv(mode, root, "VITE_GIT_COMMIT");
      const commit = VITE_GIT_COMMIT?.slice(0, 7) || (await readVersion())?.commit || "";
      return { define: { "import.meta.env.VITE_GIT_COMMIT": JSON.stringify(commit) } };
    },
    configureServer(server) {
      server.middlewares.use("/__git-status", async (request, response) => {
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("Content-Type", "application/json");
        response.end(JSON.stringify(await readVersion()));
      });
    },
  };
}

async function readVersion() {
  const file = process.env.CAMPUS_GIT_FILE;
  if (!file) return gitStatus(resolve(root, ".."));
  try {
    const { git, checked } = JSON.parse(readFileSync(file, "utf8"));
    return Date.now() - checked < 25000 ? git : null;
  } catch {
    return null;
  }
}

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
  plugins: [react(), localVersion(), mapSeedPreview()],
  server: {
    host: true,
    port,
    proxy: process.env.API_PROXY_TARGET
      ? { "/api": { target: process.env.API_PROXY_TARGET, changeOrigin: false } }
      : undefined,
  },
});
