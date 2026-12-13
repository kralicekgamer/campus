import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({
  define: { "import.meta.env.VITE_API_URL": JSON.stringify("/api") },
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
});
after(() => server.close());

const api = await server.ssrLoadModule("/src/api.js");
const { default: RouteDiagram } = await server.ssrLoadModule("/src/RouteDiagram.jsx");
const { default: StopImage } = await server.ssrLoadModule("/src/StopImage.jsx");

test("síť a detaily se čtou ze správných cest pod /api", async (t) => {
  const cases = [
    [api.getTeam, [], "/api/team", { name: "Kernel Panic", members: [] }],
    [api.getNetwork, [], "/api/v1/network", { stops: [], lines: [] }],
    [api.getStops, [], "/api/v1/stops", []],
    [api.getStop, [7], "/api/v1/stops/7", { id: 7 }],
    [api.getLines, [], "/api/v1/lines", []],
    [api.getLine, [8], "/api/v1/lines/8", { id: 8, routes: [] }],
    [api.getStopLines, [7], "/api/v1/stops/7/lines", [{ id: 8 }]],
  ];
  const byUrl = new Map(cases.map(([, , url, data]) => [url, data]));
  const fetchMock = t.mock.method(globalThis, "fetch", async (url) => {
    assert.ok(byUrl.has(url), `Unexpected request: ${url}`);
    return Response.json(byUrl.get(url));
  });
  for (const [load, args, expectedUrl, expectedData] of cases) {
    assert.deepEqual(await load(...args), expectedData);
    assert.deepEqual(fetchMock.mock.calls.at(-1).arguments, [expectedUrl]);
  }
});

test("detail linky rozlišuje chybějící linku, chybu serveru a výpadek spojení", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () => {
    return Response.json({ error: "Missing" }, { status: 404 });
  });
  await assert.rejects(api.getLine(8), api.NotFoundError);

  fetchMock.mock.mockImplementation(async () => Response.json({}, { status: 503 }));
  await assert.rejects(api.getLine(8), /HTTP 503/);

  fetchMock.mock.mockImplementation(async () => { throw new TypeError("fetch failed"); });
  await assert.rejects(api.getLine(8), /Server není dostupný/);
});

test("detail zastávky a snapshot odmítnou chybové HTTP odpovědi", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url === "/api/v1/stops/7") return Response.json({}, { status: 404 });
    return new Response("Unavailable", { status: 503 });
  });
  await assert.rejects(api.getStop(7), /zastávka neexistuje/);
  await assert.rejects(api.getNetwork(), /HTTP 503/);
});

test("diagram vykreslí zastávky okruhu v pořadí a odkáže na přestup podle ID", () => {
  const html = renderToStaticMarkup(createElement(RouteDiagram, {
    line: { color: "#123456" },
    stops: [
      { id: 7, name: "First", position: 1 },
      { id: 9, name: "Middle", position: 2 },
      { id: 7, name: "First", position: 3 },
    ],
    transfers: { 9: [{ id: 42, number: "B", name: "Blue Line", color: "#2450DF" }] },
  }));

  const stopLinks = [...html.matchAll(/href="\/stops\/(\d+)"/g)].map((match) => match[1]);
  assert.deepEqual(stopLinks, ["7", "9", "7"]);
  assert.match(html, /aria-label="Přestup na zastávce Middle"/);
  assert.match(html, /href="\/linky\/42"[^>]+aria-label="Přestup na linku B: Blue Line"/);
});

test("náhled zastávky má přístupný popis a chybějící URL zobrazí znak", () => {
  const withPhoto = renderToStaticMarkup(createElement(StopImage, {
    stop: { name: "West Gate", image_url: "/images/stops/westGate.jpg" },
  }));
  assert.match(withPhoto, /src="\/images\/stops\/westGate\.jpg"[^>]*alt="Zastávka West Gate"/);
  const placeholder = renderToStaticMarkup(createElement(StopImage, {
    stop: { name: "West Gate", image_url: null },
  }));
  assert.match(placeholder, /src="\/brand\/crest-white\.svg"[^>]*alt=""/);
});

test("vývojový generátor vrátí mapu pro platný seed a odmítne chybný požadavek", async () => {
  function request(url, method = "GET") {
    return new Promise((resolve, reject) => {
      let status;
      server.middlewares.handle({ url, method, headers: {} }, {
        writeHead(code) {
          status = code;
        },
        end(body) {
          resolve({ status, body });
        },
      }, (error) => reject(error ?? new Error(`Unhandled request: ${url}`)));
    });
  }

  const endpoint = "/__map-preview/generate";
  assert.equal((await request(`${endpoint}?seed=-1`)).status, 400);
  assert.equal((await request(`${endpoint}?seed=4294967296`)).status, 400);
  assert.equal((await request(`${endpoint}?seed=123`, "POST")).status, 405);
  const response = await request(`${endpoint}?seed=123`);
  assert.equal(response.status, 200);
  const map = JSON.parse(response.body);
  assert.equal(map.seed, 123);
  assert.ok(map.roads.length > 0);
});
