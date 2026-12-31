import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { resultTarget } from "../src/connections/returnToResults.js";

const server = await createServer({
  define: { "import.meta.env.VITE_API_URL": JSON.stringify("/api") },
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
});
after(() => server.close());

const { SearchForm } = await server.ssrLoadModule("/src/connections/SearchForm.jsx");
const { ConnectionCard } = await server.ssrLoadModule("/src/connections/ConnectionCard.jsx");
const { loadStopLines } = await server.ssrLoadModule("/src/shared/useStopLines.js");
const { default: Notice } = await server.ssrLoadModule("/src/shared/Notice.jsx");
const { default: ErrorPage } = await server.ssrLoadModule("/src/shared/ErrorPage.jsx");
const api = await server.ssrLoadModule("/src/api.js");
const { SiteHeader } = await server.ssrLoadModule("/src/Layout.jsx");
const { default: App } = await server.ssrLoadModule("/src/App.jsx");
const { checkServices, StatusPanel } = await server.ssrLoadModule("/src/StatusPage.jsx");
const { default: NetworkMap } = await server.ssrLoadModule("/src/NetworkMap.jsx");
const { default: RouteDiagram } = await server.ssrLoadModule("/src/RouteDiagram.jsx");
const { default: StopImage } = await server.ssrLoadModule("/src/StopImage.jsx");
const { default: StopPopup } = await server.ssrLoadModule("/src/map/StopPopup.jsx");
const { default: StopsLayer } = await server.ssrLoadModule("/src/map/StopsLayer.jsx");

const { TripDetails } = await server.ssrLoadModule("/src/Timetable.jsx");
const { default: LayerControl } = await server.ssrLoadModule("/src/map/LayerControl.jsx");

test("úvodní stránka zobrazuje název akademie, tým a odkaz na Status", () => {
  const html = renderToStaticMarkup(createElement(App));
  assert.match(html, /<h1>Think different Academy<\/h1>/);
  assert.match(html, /<a [^>]*href="\/status"[^>]*>.*Status<\/a>/);
  assert.doesNotMatch(html, /Status:/);
  assert.match(html, /<footer class="team-signature">.*Načítání týmu…/);
});

test("Status rozlišuje výpadek webu, databáze a nedostupný backend", async (t) => {
  for (const [web, status, body, backend, database] of [
    [true, 200, "ok", true, true],
    [false, 200, "ok", true, true],
    [true, 503, "loading", true, false],
    [true, 502, null, false, null],
  ]) {
    const mock = t.mock.method(globalThis, "fetch", async (url, options) => {
      if (url === "/" && options.method === "HEAD") return { ok: web };
      if (url !== "/api/v1/health") throw new Error("Neznámá cesta");
      return body ? Response.json({ status: body }, { status }) : new Response("Chyba", { status });
    });
    const result = await checkServices();
    mock.mock.restore();
    assert.deepEqual([result.web, result.backend, result.database], [web, backend, database]);
    const html = renderToStaticMarkup(createElement(StatusPanel, { result }));
    assert.match(html, /DEV mód/);
    const mysql = html.match(/<dt>MySQL<\/dt><dd>(.*?)<\/dd>/)[1];
    assert.equal(mysql.includes("Nelze ověřit"), database === null);
    assert.equal(html.includes("Výpadek"), !(web && backend && database));
  }
});

test("Status v produkci skrývá větev i stav pracovní kopie", () => {
  const git = { branch: "soukroma-vetev", dirty: true };
  const html = renderToStaticMarkup(createElement(StatusPanel, { dev: false, git }));
  assert.match(html, /Kontroluji/);
  assert.match(html, /Produkce/);
  assert.match(html, /Commit/);
  assert.doesNotMatch(html, /DEV mód|Výpadek|Větev|soukroma-vetev|Necommitované změny/);
});

test("Status při vývoji rozlišuje čistou, změněnou a nedostupnou pracovní kopii", () => {
  for (const [dirty, label] of [
    [true, "Ano"],
    [false, "Ne"],
    [null, "Nelze ověřit"],
  ]) {
    const git = { branch: "vyvoj", commit: "abcdef0", dirty };
    const html = renderToStaticMarkup(createElement(StatusPanel, { dev: true, git }));
    assert.match(html, /Lokální vývoj/);
    assert.match(html, />vyvoj</);
    assert.match(html, />abcdef0</);
    assert.match(html, /Necommitované změny/);
    assert.ok(html.includes(">" + label + "<"));
  }
});

test("tlačítko menu odkazuje na sbalenou navigaci se všemi hlavními odkazy", () => {
  const html = renderToStaticMarkup(createElement(SiteHeader));
  assert.match(html, /<button[^>]+aria-label="Menu" aria-controls="site-navigation" aria-expanded="false"/);
  const navigation = html.match(/<nav id="site-navigation"[^>]*>(.*?)<\/nav>/)?.[1];
  assert.ok(navigation);
  assert.deepEqual(
    [...navigation.matchAll(/href="([^"]+)"/g)].map((match) => match[1]),
    ["/spojeni", "/stops", "/linky", "/mapa"],
  );
});

test("navigace označuje právě jednu aktuální sekci i na detailu", () => {
  for (const [path, section] of [
    ["/stops/8", "/stops"],
    ["/linky/42", "/linky"],
    ["/spojeni/", "/spojeni"],
    ["/mapa", "/mapa"],
  ]) {
    const html = renderToStaticMarkup(createElement(SiteHeader, { path }));
    assert.equal(html.match(/aria-current="[^"]+"/g)?.length, 1);
    assert.ok(html.includes('href="' + section + '" aria-current='));
  }
});

test("síť a detaily se čtou ze správných cest pod /api", async (t) => {
  const cases = [
    [api.timetable, ["lines/7/trips"], "/api/v1/lines/7/trips", []],
    [api.timetable, ["stops/7/departures"], "/api/v1/stops/7/departures", []],
    [api.timetable, ["trips/7"], "/api/v1/trips/7", { id: 7 }],
    [api.timetable, ["vehicles/active"], "/api/v1/vehicles/active", { vehicles: [] }],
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

  fetchMock.mock.mockImplementation(async () => {
    throw new TypeError("fetch failed");
  });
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

test("schéma sítě vykreslí zastávky na znamení a přestupní stanice s bílým středem", () => {
  const stops = [
    { id: 7, name: "Pixel Park", x: 10, y: 10, is_on_request: false },
    { id: 9, name: "Stack Garden", x: 20, y: 10, is_on_request: true },
    { id: 15, name: "Ada Exchange", x: 30, y: 10, is_on_request: true },
    { id: 16, name: "Kernel Hub", x: 40, y: 10, is_on_request: false },
  ];
  const routeStops = stops.map(({ id, name }, index) => ({ id, name, position: index + 1 }));
  const html = renderToStaticMarkup(
    createElement(NetworkMap, {
      stops,
      lineDetails: [
        { id: 42, number: "A", name: "Green Line", color: "#00AA60", routes: [{ stops: routeStops }] },
        {
          id: 43,
          number: "B",
          name: "Yellow Line",
          color: "#F4D443",
          routes: [{ stops: routeStops.slice(-2) }],
        },
      ],
    }),
  );

  const stations = new Map(
    [...html.matchAll(/<a href="\/stops\/(\d+)"[^]*?<\/a>/g)].map(([station, id]) => [id, station]),
  );
  assert.match(stations.get("7"), /<circle r="9" fill="#00AA60"><\/circle>/);
  assert.match(stations.get("9"), /aria-label="Stack Garden, zastávka na znamení, linky A"/);
  assert.match(stations.get("9"), /<circle r="7" fill="white" stroke="#00AA60" stroke-width="4">/);
  assert.match(stations.get("15"), /aria-label="Ada Exchange, zastávka na znamení, linky A, B"/);
  assert.match(stations.get("15"), /<circle r="15" fill="white">/);
  assert.match(stations.get("15"), /<circle r="12" fill="none" stroke="#00AA60"/);
  assert.match(stations.get("15"), /<circle r="12" fill="none" stroke="#F4D443"/);
  assert.match(stations.get("16"), /<circle r="15" fill="white">/);
  assert.match(stations.get("16"), /<circle r="12" fill="none" stroke="#00AA60" stroke-width="6"/);
  assert.match(stations.get("16"), /<circle r="12" fill="none" stroke="#F4D443" stroke-width="6"/);
  assert.match(html, /<i class="network__legend-on-request" aria-hidden="true"><\/i>Zastávka na znamení/);
});

test("diagram zachová pořadí okruhu a přiřadí odkaz na návaznou linku ke správné zastávce", () => {
  const html = renderToStaticMarkup(
    createElement(RouteDiagram, {
      line: { color: "#123456" },
      stops: [
        { id: 7, name: "First", position: 1 },
        { id: 9, name: "Middle", position: 2 },
        { id: 7, name: "First", position: 3 },
      ],
      transfers: { 9: [{ id: 42, number: "B", name: "Blue Line", color: "#2450DF" }] },
    }),
  );

  const stopLinks = [...html.matchAll(/href="\/stops\/(\d+)"/g)].map((match) => match[1]);
  assert.deepEqual(stopLinks, ["7", "9", "7"]);
  assert.match(
    html,
    /href="\/stops\/9">Middle<\/a><ul class="route-diagram__transfers" aria-label="Návazné linky na zastávce Middle"/,
  );
  assert.match(html, /href="\/linky\/42"[^>]+aria-label="Linka B: Blue Line">B<\/a>/);
  assert.match(html, /class="route-diagram__transfer-label" aria-hidden="true">Přestup<\/span>/);
});

test("náhled zastávky má přístupný popis a chybějící URL zobrazí znak", () => {
  const withPhoto = renderToStaticMarkup(
    createElement(StopImage, {
      stop: { name: "West Gate", image_url: "/images/stops/westGate.jpg" },
    }),
  );
  assert.match(withPhoto, /src="\/images\/stops\/westGate\.jpg"[^>]*alt="Zastávka West Gate"/);
  const placeholder = renderToStaticMarkup(
    createElement(StopImage, {
      stop: { name: "West Gate", image_url: null },
    }),
  );
  assert.match(placeholder, /src="\/brand\/crest-white\.svg"[^>]*alt=""/);
});

test("mapa vykreslí stejnou značku pro všechny zastávky s polohou", () => {
  const html = renderToStaticMarkup(
    createElement(StopsLayer, {
      transform: { scale: 1, offset: { x: 0, y: 0 } },
      stops: [
        { id: 1, name: "Pixel Park", x: 1, y: 2, is_on_request: false },
        { id: 2, name: "Stack Garden", x: 3, y: 4, is_on_request: true },
        { id: 3, name: "Bez polohy", x: null, y: 5, is_on_request: true },
      ],
    }),
  );

  assert.match(html, /aria-label="Zastávka Pixel Park"><circle class="map-stop__dot"/);
  assert.match(html, /aria-label="Zastávka Stack Garden \(na znamení\)"><circle class="map-stop__dot"/);
  assert.doesNotMatch(html, /Bez polohy/);
});

test("okno zastávky odkazuje podle ID a rozlišuje dostupné, chybějící a neznámé vybavení", () => {
  const props = {
    stop: {
      id: 17,
      name: "Pixel Park",
      has_wifi: false,
      has_shelter: true,
      has_display: null,
      is_on_request: false,
    },
    lines: [{ id: 42, number: "A", name: "Green Line", color: "#00AA60" }],
  };
  const html = renderToStaticMarkup(createElement(StopPopup, props));
  assert.match(html, /href="\/stops\/17">Pixel Park<\/a>/);
  assert.match(html, /href="\/linky\/42" aria-label="Linka A: Green Line"/);
  assert.match(html, /<li title="Přístřešek: ano" class="map-stop-popup__feature--available">/);
  assert.match(html, /<li title="Wi-Fi: ne">/);
  assert.equal((html.match(/<mask\b/g) ?? []).length, 1);
  assert.doesNotMatch(html, /Odjezdový panel/);
  assert.doesNotMatch(html, /Zastávka na znamení/);

  const onRequest = renderToStaticMarkup(
    createElement(StopPopup, {
      ...props,
      stop: { ...props.stop, is_on_request: true },
    }),
  );
  assert.match(
    onRequest,
    /Pixel Park<\/a><svg class="map-stop-popup__on-request"[^>]+aria-label="Zastávka na znamení"/,
  );
  assert.equal((onRequest.match(/<mask\b/g) ?? []).length, 1);

  const preview = renderToStaticMarkup(createElement(StopPopup, { ...props, preview: true }));
  assert.match(preview, /aria-label="Linka A"/);
  assert.doesNotMatch(preview, /href=/);
});

test("vývojový generátor vrátí mapu pro platný seed a odmítne chybný požadavek", async () => {
  function request(url, method = "GET") {
    return new Promise((resolve, reject) => {
      let status;
      server.middlewares.handle(
        { url, method, headers: {} },
        {
          writeHead(code) {
            status = code;
          },
          end(body) {
            resolve({ status, body });
          },
        },
        (error) => reject(error ?? new Error(`Unhandled request: ${url}`)),
      );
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

function tripHtml(now, search = "") {
  const trip = {
    id: 700,
    route_id: 42,
    line: { id: 17, number: "A", color: "#123456" },
    destination: { name: "Cíl" },
    stops: ["Start", "Přestup", "Cíl"].map((name, i) => ({
      stop: { id: 80 + i, name },
      stop_order: i + 1,
      arrival_time: ["23:50", "23:55", "00:04"][i],
      departure_time: ["23:50", "23:56", "00:04"][i],
      arrival_day_offset: Number(i === 2),
      departure_day_offset: Number(i === 2),
    })),
  };
  return renderToStaticMarkup(createElement(TripDetails, { trip, now, search }));
}

test("Před příjezdem je poloha skrytá s předchozími zastávkami", () => {
  const html = tripHtml(1432, "?zastavka=81&odjezd=23:56");
  assert.match(html, /class="back-link" href="\/stops\/81"/);
  assert.match(html, /class="boarding"><a[^>]+href="\/stops\/81"/);
  assert.doesNotMatch(html, /journey-marker|odhad podle jízdního řádu/);
  assert.match(html, /Zobrazit předchozí zastávky/);
  assert.deepEqual(
    [...html.matchAll(/class="journey-grid" href="\/stops\/(\d+)"/g)].map((m) => m[1]),
    ["81", "82"],
  );
  assert.match(html, /00:04.*⁺¹/);
});

test("Od okamžiku příjezdu je značka viditelná přímo na vybrané zastávce", () => {
  const html = tripHtml(1435, "?zastavka=81&odjezd=23:56");
  assert.match(html, /class="boarding">.*class="journey-marker"/);
  assert.match(html, /odhad podle jízdního řádu/);
});

test("Po odjezdu zůstane značka viditelná a skrývají se jen dřívější zastávky", () => {
  const html = tripHtml(1, "?zastavka=81&odjezd=23:56");
  assert.match(html, /Zobrazit předchozí zastávky/);
  assert.doesNotMatch(html, /href="\/stops\/80"/);
  assert.match(html, /class="journey-marker"/);
});

test("Přímý odkaz i neplatný nástup vrací na správnou trasu podle databázového ID", () => {
  for (const search of ["", "?zastavka=999", "?zastavka=81&odjezd=07:00"]) {
    const html = tripHtml(600, search);
    assert.match(html, /href="\/linky\/17\?smer=42"/);
    assert.doesNotMatch(html, /journey-marker|class="boarding"/);
  }
});

test("Neaktivní vrstva vozidel je označená a nelze ji zapnout", () => {
  const html = renderToStaticMarkup(
    createElement(LayerControl, {
      layers: [{ id: "vehicles", label: "Vozidla", mock: true }],
      visible: { vehicles: false },
    }),
  );
  assert.match(html, /<input[^>]*disabled/);
  assert.match(html, /připravujeme/);
});

test("Jízdní řád rozlišuje nenalezený spoj a nedostupnou službu", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 404 }));
  await assert.rejects(api.timetable("trips/12"), {
    message: "Tento spoj se nepodařilo najít.",
    constructor: api.NotFoundError,
  });
  fetch.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  await assert.rejects(api.timetable("trips/12"), /nepodařilo načíst/);
});

test("Chybová stránka nabídne cestu dál a opakování jen při výpadku", () => {
  for (const error of [undefined, new api.NotFoundError(), new Error()]) {
    const html = renderToStaticMarkup(
      createElement(ErrorPage, { error, title: "Spoj", href: "/spojeni", label: "Vyhledat spojení" }),
    );
    assert.match(html, /role="alert"/);
    assert.match(html, /href="\/spojeni">(?:<svg.*?<\/svg>)?Vyhledat spojení<\/a>/);
    const temporary = error && !(error instanceof api.NotFoundError);
    assert.equal(html.includes("Zkusit znovu"), !!temporary);
    assert.equal(html.includes("Chyba 404"), !temporary);
    assert.equal(html.includes("Tudy nic nejede."), !temporary);
    assert.equal(html.includes("/images/404.svg"), !temporary);
    assert.equal(html.includes("Na úvod"), !temporary);
  }
});

test("Statická 404 zachová návrat k výchozí zastávce i odkaz na úvod", () => {
  const html = renderToStaticMarkup(
    createElement(ErrorPage, {
      error: new api.NotFoundError(),
      title: "Tento spoj se nepodařilo najít.",
      href: "/stops/2",
      label: "Zpět na zastávku",
    }),
  );
  assert.match(html, /<p>Tento spoj se nepodařilo najít\.<\/p>/);
  assert.match(html, /<a href="\/stops\/2">.*?Zpět na zastávku<\/a>/);
  assert.match(html, /<a href="\/">.*?Na úvod<\/a>/);
});

test("Hledání spojení zachová ID, datum, čas i záporný kurzor", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", async () => Response.json({ results: [] }));
  const query = { from: 80, to: 82, date: "2026-12-31", time: "23:55", cursor: -5 };
  assert.deepEqual(await api.getConnections(query), { results: [] });
  assert.equal(
    mock.mock.calls[0].arguments[0],
    "/api/v1/connections?from=80&to=82&date=2026-12-31&time=23%3A55&cursor=-5",
  );
  mock.mock.mockImplementation(() => Response.json({ error: "Chybná zastávka" }, { status: 400 }));
  await assert.rejects(api.getConnections(query), {
    constructor: api.InvalidConnectionError,
    message: "Chybná zastávka",
  });
});

test("Rozbalená cesta ukáže čekání, zastávky a odkazy na oba spoje", async () => {
  const legs = [0, 1].map((i) => ({
    trip_id: 710 + i,
    destination: { name: "Konečná" },
    wait: i * 5,
    service_date: "2026-12-31",
    line: { id: 11 + i, number: ["A", "B"][i], color: "#123456" },
    stops: [0, 1].map((j) => ({
      stop_order: j + 1,
      id: 80 + i + j,
      name: ["Start", "Most", "Cíl"][i + j],
      departure_time: i ? "23:55" : "23:45",
      arrival_time: i ? "00:02" : "23:50",
      departure_day_offset: 0,
      arrival_day_offset: i * j,
    })),
  }));
  const result = {
    legs,
    duration: 17,
    departure_time: "23:45",
    arrival_time: "00:02",
    departure_day_offset: 0,
    arrival_day_offset: 1,
  };
  const query = { from: 80, to: 82, date: "2026-12-31", time: "23:30", cursor: 5 };
  const html = renderToStaticMarkup(
    createElement(ConnectionCard, { result, index: 6, query, expanded: true }),
  );
  assert.match(html, /Přestup · čekání 5 min/);
  assert.match(html, /href="\/stops\/81"/);
  assert.match(html, /spoje\/710\?zastavka=80/);
  assert.match(html, /spoje\/711\?zastavka=81.*%23cesta-6/);
  assert.match(html, /00:02<sup>\+1/);
  const compact = renderToStaticMarkup(
    createElement(ConnectionCard, { result, index: 6, query, expanded: false }),
  );
  assert.doesNotMatch(compact, /<details/);
  assert.equal(compact.match(/href="\/stops\/81"/g).length, 2);
  assert.match(compact, /Start.*Most.*čekání 5 min.*Most.*Cíl/);
  legs[0].stops.splice(1, 0, {
    id: 90,
    name: "Mezizastávka",
    stop_order: 9,
    departure_time: "23:46",
    departure_day_offset: 0,
  });
  for (const expanded of [false, true]) {
    const card = renderToStaticMarkup(createElement(ConnectionCard, { result, index: 6, query, expanded }));
    assert.equal(card.includes("Mezizastávka"), expanded);
    assert.ok(card.includes(expanded ? "Skrýt mezizastávky" : "Zobrazit mezizastávky"));
    assert.ok(card.includes(`aria-expanded="${expanded}"`));
    const detail = new URL(
      card.match(/href="(\/spoje\/710[^"]+)"/)[1].replaceAll("&amp;", "&"),
      "https://campus.test",
    );
    const back = new URL(detail.searchParams.get("navrat"), detail);
    assert.equal(back.searchParams.get("cursor"), "5");
    assert.deepEqual(resultTarget(back.hash), { id: "cesta-6", expanded: expanded ? [6] : [] });
  }
});

test("Návrat k výsledkům respektuje datum jízdy a odmítne cizí URL", () => {
  assert.deepEqual(resultTarget("#cesta--3"), { id: "cesta--3", expanded: [-3] });
  assert.equal(resultTarget("#cesta-xyz"), null);
  const params = new URLSearchParams({ datum: "2099-12-31", navrat: "/spojeni?from=80&to=82#cesta-1" });
  const html = tripHtml(1435, params.toString());
  assert.match(html, /href="\/spojeni\?from=80&amp;to=82#cesta-1"/);
  assert.doesNotMatch(html, /journey-marker/);
  assert.doesNotMatch(tripHtml(1435, "?navrat=//example.org"), /example.org/);
});

test("Výběr odjezdu zobrazuje české datum a 24hodinový čas nezávisle na prohlížeči", async () => {
  for (const time of ["00:05", "14:30"]) {
    const html = renderToStaticMarkup(
      createElement(SearchForm, {
        stops: [],
        query: { date: "2027-01-13", time },
      }),
    );
    assert.match(html, />13\. 01\. 2027</);
    assert.ok(html.includes(">" + time + "<"));
    assert.doesNotMatch(html, /type="(date|time)"/);
  }
});

test("dílčí výpadek linek nezablokuje další zastávku, opakované ID se načte jednou", async (t) => {
  const lines = [
    { id: 44, number: "2" },
    { id: 5, number: "44" },
  ];
  const fetchMock = t.mock.method(globalThis, "fetch", async (url) => {
    if (url === "/api/v1/stops/3/lines") return new Response(null, { status: 503 });
    return Response.json(lines);
  });
  assert.deepEqual(await loadStopLines([3, 8, 3]), { 8: lines });
  assert.equal(fetchMock.mock.callCount(), 2);
  assert.deepEqual(await loadStopLines([3, 8], 44), { 8: [lines[1]] });
});

test("běžný stav a chyba mají odlišné role, požadavek lze opakovat", () => {
  const render = (props) => renderToStaticMarkup(createElement(Notice, props, "Zpráva"));
  assert.match(render({}), /role="status"/);
  assert.doesNotMatch(render({}), /<button/);
  const error = render({ error: true, retry: () => {} });
  assert.match(error, /role="alert"/);
  assert.match(error, /Zkusit znovu/);
});
