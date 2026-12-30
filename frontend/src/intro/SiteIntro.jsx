import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { bakeGlow, bakeLogo, bakeSvg, drawSprite, levelFor, releaseSprites } from "./introSprites";
import { AXLE_MID, BUS, BusDefs, CITY_LAYERS, IntroBus, SIGN_BOX, SceneryDefs, Sign } from "./introArt";
import {
  BULB,
  LOGO,
  LOOP_END,
  LOOP_START,
  RAYS,
  ROAD_Y,
  ROUTE_LENGTH,
  STOPS,
  distanceAtX,
  mixCamera,
  pointAt,
  routeSlice,
} from "./introGeometry";
import "./intro.css";

/*
 * „Linka, která dostala nápad“
 * Scénu snímá jedna kamera, která má čtyři záběry:
 *   autobus zblízka → znak uprostřed → celé logo → logo přesně na místě v hlavičce webu.
 * GSAP mění jen čísla v objektu `p`, funkce render() z nich dopočítá snímek. React se nepřekresluje.
 *
 * Výkon: všechny kresby se před startem předvykreslí do bitmap (introSprites.js) a při jízdě se jen
 * skládají na jedno plátno. Prohlížeč tak za jízdy nevykresluje žádné SVG ani nepřepočítává rozvržení.
 * Rozměry stránky se měří pouze na začátku, při změně okna a před závěrem, nikdy v každém snímku.
 */

const BUS_SCALE = 0.05; // autobus měří 20 jednotek světa
const HALF_BASE = ((BUS.frontAxle - BUS.rearAxle) / 2) * BUS_SCALE;
const STOP_X = -34; // kde autobus zblízka přibrzdí
const SIGN_X = STOP_X + 12.5;
const WATCHDOG_MS = 12000;
const MAX_DPR = 2; // jemnější trasa už na telefonu není vidět, jen stojí výkon
const MAX_CANVAS_PIXELS = 5.2e6; // cena trasy na GPU roste s plochou, na 4K displejích ji proto omezíme
const PREPARE_LIMIT_MS = 4000; // když se kresby nestihnou připravit, intro se přeskočí
const WARM_UP = [1.3, 1.9, 2.95, 3.5]; // okamžiky pro zahřátí GPU (s)
const WARM_UP_LIMIT_MS = 600;
const GLOW = [
  [0, "rgb(255 255 255 / 0.85)"],
  [0.22, "rgb(145 245 173 / 0.75)"],
  [0.6, "rgb(109 212 177 / 0.22)"],
  [1, "rgb(109 212 177 / 0)"],
];

const clamp01 = (v) => Math.min(Math.max(v, 0), 1);
const lerp = (a, b, t) => a + (b - a) * t;
const popEase = gsap.parseEase("back.out(2.6)");
const flyEase = gsap.parseEase("sine.inOut");
const stopColor = gsap.utils.interpolate("#ffffff", "#91f5ad");

const smoothstep = (t) => t * t * (3 - 2 * t);

// Rozjezd: rychlost plynule naroste (bez trhnutí na začátku i na konci) a pak je stálá.
const RAMP = 0.5;
const rampEase = (u) => {
  const x = u / RAMP;
  const distance = u < RAMP ? RAMP * (x ** 3 - x ** 4 / 2) : u - RAMP / 2;
  return distance / (1 - RAMP / 2);
};

const NAME_X = 88; // kde v logu začíná název
const NAME_MASK = 240; // šířka masky názvu, posledních 16 % je měkká hrana
export default function SiteIntro({ speed = 1, freezeAt = null, onReady, onDone }) {
  const rootRef = useRef(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const one = (selector) => root.querySelector(selector);
    const all = (selector) => [...root.querySelectorAll(selector)];
    const el = {
      backdrop: one(".site-intro__backdrop"),
      curtain: one(".site-intro__curtain"),
      sheet: one(".site-intro__sheet"),
      tone: one(".site-intro__tone"),
      caps: all(".site-intro__cap"),
      skip: one(".site-intro__skip"),
      canvas: one("canvas"),
      art: one(".site-intro__art"),
    };
    const ctx = el.canvas.getContext("2d");
    const nameCanvas = document.createElement("canvas"); // pomocné plátno pro měkkou hranu názvu
    let sprites = null;
    let pixelRatio = 1;
    const header = document.querySelector(".site-header");
    const headerLogo = header?.querySelector(".site-logo img");
    const navLinks = header ? [...header.querySelectorAll(".site-nav a")] : [];
    const main = document.querySelector("main");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const p = {
      s: distanceAtX(STOP_X), // ujetá vzdálenost
      pan: -7, // drobný dojezd kamery zblízka
      zoom: 0, // zblízka → znak
      lockup: 0, // znak → celé logo
      dock: 0, // celé logo → hlavička
      pitch: 0, // náklon karoserie (° , kladně = čumák dolů)
      heave: 0, // propružení
      idea: 0, // žárovka na střeše
      beam: 0,
      sign: 0,
      streaks: 0,
      tail: 0, // odkud je trasa ještě vidět
      rays: 0, // zastávky → paprsky znaku
      rayGlow: 1,
      reveal: 0, // poloměr světla, které odkrývá znak
      ring: 0,
      glow: 0,
      name: 0,
      tone: 0,
      sheet: 0, // modrá plocha → hlavička
      world: 1,
    };

    let finished = false;
    let docking = false;
    let overflowLocked = false;
    let skipTl;
    let view = { width: 1, height: 1 };

    const rideRatio = () =>
      Math.min(
        window.devicePixelRatio || 1,
        MAX_DPR,
        Math.sqrt(MAX_CANVAS_PIXELS / (view.width * view.height)),
      );
    // Zbývá už jen logo: plátno může mít plné rozlišení displeje.
    const logoOnly = () => p.lockup >= 1 && p.tail >= p.s && p.rayGlow <= 0 && p.glow <= 0 && p.ring <= 0;
    function sizeCanvas(ratio) {
      const width = Math.round(view.width * ratio);
      const height = Math.round(view.height * ratio);
      pixelRatio = ratio;
      if (el.canvas.width === width && el.canvas.height === height) return;
      el.canvas.width = width;
      el.canvas.height = height;
      drawn = "";
    }
    let drawn = ""; // podpis posledního snímku, stejný se nekreslí dvakrát
    let headerBox = { bottom: 0, logo: null };
    /** Prohlížeč zarovnává <img> na celé pixely displeje; stejně zarovnané logo na konci neposkočí. */
    const snapToPixels = (rect) => {
      if (!rect?.width) return null;
      const ratio = window.devicePixelRatio || 1;
      const snap = (value) => Math.round(value * ratio) / ratio;
      return { left: snap(rect.left), top: snap(rect.top), width: snap(rect.right) - snap(rect.left) };
    };
    const measure = () => {
      view = { width: root.clientWidth, height: root.clientHeight };
      headerBox = {
        bottom: Math.floor(header?.getBoundingClientRect().bottom ?? 0),
        logo: snapToPixels(headerLogo?.getBoundingClientRect()),
      };
      sizeCanvas(logoOnly() ? window.devicePixelRatio || 1 : rideRatio());
      if (docking) el.backdrop.style.top = `${headerBox.bottom}px`;
    };

    // Do stylu se zapisuje jen skutečná změna, výdrž loga tak nestojí žádnou práci.
    const written = new Map();
    const setStyle = (node, property, value) => {
      let styles = written.get(node);
      if (!styles) written.set(node, (styles = {}));
      if (styles[property] === value) return;
      styles[property] = value;
      node.style[property] = value;
    };
    const setOpacity = (node, value) => {
      setStyle(node, "opacity", Math.round(value * 1000) / 1000);
      setStyle(node, "visibility", value > 0.001 ? "inherit" : "hidden");
    };

    /* ---------- kamera ---------- */
    const closeUp = () => {
      const busPx = Math.min(view.width * 0.62, view.height * 0.95, 760);
      const k = busPx / (BUS.width * BUS_SCALE);
      return { k, x: view.width / 2 - (STOP_X + 1.5 + p.pan) * k, y: view.height * 0.66 - ROAD_Y * k };
    };
    const crestShot = () => {
      const k = Math.min((view.height * 0.4) / LOGO.height, (view.width * 0.54) / LOGO.crestWidth);
      return { k, x: view.width / 2 - (LOGO.crestWidth / 2) * k, y: view.height / 2 - (LOGO.height / 2) * k };
    };
    const logoShot = () => {
      const k = Math.min(view.width * 0.78, view.height * 1.2, 700) / LOGO.width;
      return { k, x: view.width / 2 - (LOGO.width / 2) * k, y: view.height / 2 - (LOGO.height / 2) * k };
    };
    const headerShot = () => {
      const rect = headerBox.logo;
      if (!rect?.width) return logoShot();
      return { k: rect.width / LOGO.width, x: rect.left, y: rect.top };
    };
    const camera = () => {
      if (p.dock > 0) return mixCamera(logoShot(), headerShot(), p.dock);
      if (p.lockup > 0) return mixCamera(crestShot(), logoShot(), p.lockup);
      const cam = mixCamera(closeUp(), crestShot(), p.zoom);
      if (p.zoom <= 0 || p.zoom >= 1) return cam;
      // Kamera autobus sleduje: když se blíží k pravému okraji, měkce ho dožene.
      const soft = view.width * 0.05;
      const over = (pointAt(p.s).x * cam.k + cam.x - view.width * 0.68) / soft;
      const follow = soft * Math.log1p(Math.exp(Math.min(over, 50)));
      return { ...cam, x: cam.x - follow * smoothstep(Math.min(p.zoom * 5, 1)) * (1 - p.zoom ** 4) };
    };

    /* ---------- jeden snímek ---------- */
    /** Souřadnice plátna = souřadnice světa v záběru kamery. */
    const useWorld = (cam) => {
      const k = pixelRatio * cam.k;
      ctx.setTransform(k, 0, 0, k, pixelRatio * cam.x, pixelRatio * cam.y);
    };

    function drawCity(cam, opacity) {
      if (opacity <= 0) return;
      // Vzdálenější vrstvy víc následují kameru, takže se zdánlivě posouvají pomaleji = paralaxa.
      const travelled = (view.width / 2 - cam.x) / cam.k - (STOP_X + 1.5 + p.pan);
      ctx.globalAlpha = 1;
      CITY_LAYERS.forEach((layer, i) => {
        useWorld(cam);
        const shift = p.pan * layer.pan + travelled * layer.travel + tl.time() * (layer.drift ?? 0);
        ctx.translate(shift, 0);
        if (layer.sway) {
          // Zeleň se ve větru nakloní kolem paty; stojí to jen jinou matici, nic se nepřekresluje.
          const lean = Math.sin(tl.time() * 1.9) * 0.014;
          ctx.transform(1, 0, -lean, 1, lean * layer.sway, 0);
        }
        // Ostřejší výřez stačí, dokud pokrývá celou obrazovku.
        const { full, detail } = sprites.city[i];
        const left = -cam.x / cam.k - shift;
        const covers =
          detail &&
          left > detail.box[0] + 0.5 &&
          left + view.width / cam.k < detail.box[0] + detail.box[2] - 0.5;
        drawSprite(ctx, covers ? detail : full, cam.k * pixelRatio);
      });
      if (opacity >= 1) return;
      // Město mizí jako celek (kreslí se první, na plátně zatím nic jiného není), vrstvy tak skrz sebe neprosvítají.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = 1 - opacity;
      ctx.fillRect(0, 0, el.canvas.width, el.canvas.height);
      ctx.globalCompositeOperation = "source-over";
    }

    function drawSign(cam) {
      const opacity = p.sign > 0 ? clamp01(1.6 - p.zoom * 1.8) : 0;
      if (opacity <= 0) return;
      const pop = popEase(clamp01(p.sign));
      useWorld(cam);
      ctx.globalAlpha = opacity;
      ctx.translate(SIGN_X, ROAD_Y);
      ctx.scale(pop, pop);
      drawSprite(ctx, sprites.sign, cam.k * pixelRatio * pop);
    }

    function drawBus(cam, lineWidth) {
      if (p.lockup >= 1) return; // po odjezdu se už neukáže, i když se celý svět zmenší do hlavičky
      const rear = pointAt(p.s - HALF_BASE);
      const front = pointAt(p.s + HALF_BASE);
      const angle = Math.atan2(front.y - rear.y, front.x - rear.x);
      useWorld(cam);
      // Kola stojí na horní hraně trasy.
      ctx.translate(
        (rear.x + front.x) / 2 + (Math.sin(angle) * lineWidth) / 2,
        (rear.y + front.y) / 2 - (Math.cos(angle) * lineWidth) / 2,
      );
      ctx.rotate(angle);
      ctx.scale(BUS_SCALE, BUS_SCALE);
      ctx.translate(-AXLE_MID, 0);
      const k = cam.k * pixelRatio * BUS_SCALE;
      const spin = p.s / (BUS.wheelRadius * BUS_SCALE); // kolo se otočí přesně o ujetou dráhu
      const bounce = Math.sin(p.s * 0.9) * 0.7; // drobné nerovnosti silnice
      const opacity = { "js-beam": p.beam, "js-bulb": p.idea, "js-spark": p.idea, "js-streaks": p.streaks };

      sprites.bus.forEach(({ sprite, role, inBody }) => {
        const alpha = clamp01(opacity[role] ?? 1);
        if (alpha <= 0) return;
        ctx.save();
        ctx.globalAlpha = alpha;
        if (inBody) {
          ctx.translate(AXLE_MID, p.heave + bounce - 20);
          ctx.rotate((p.pitch * Math.PI) / 180);
          ctx.translate(-AXLE_MID, 20);
        }
        if (role === "js-passengers") ctx.translate(p.pitch * 2.4, 0); // setrvačnost cestujících
        if (role === "js-wheel") {
          const [x, y, width, height] = sprite.box;
          ctx.translate(x + width / 2, y + height / 2);
          ctx.rotate(spin);
          ctx.translate(-x - width / 2, -y - height / 2);
        }
        drawSprite(ctx, sprite, k);
        ctx.restore();
      });
    }

    function drawStops() {
      STOPS.forEach((stop, i) => {
        const pop = popEase(clamp01((p.s - stop.s - 3) / 45));
        if (pop < 0.01) return;
        const fly = flyEase(clamp01(p.rays * 1.6 - i * 0.12));
        const [x1, y1, x2, y2] = RAYS[i];
        const width = lerp(7.4, 4.7, fly) * pop;
        ctx.beginPath();
        ctx.moveTo(lerp(stop.x, x1, fly), lerp(stop.y, y1, fly));
        ctx.lineTo(lerp(stop.x, x2, fly) + 0.001, lerp(stop.y, y2, fly)); // nulová úsečka by se nevykreslila
        ctx.globalAlpha = p.rayGlow;
        ctx.strokeStyle = stopColor(fly);
        ctx.lineWidth = width;
        ctx.stroke();
        ctx.globalAlpha = p.rayGlow * (1 - fly);
        ctx.strokeStyle = "#0257a5";
        ctx.lineWidth = width * 0.48;
        ctx.stroke();
      });
    }

    /** Trasa, zastávky a prstenec světla: jediné tvary, které se kreslí v každém snímku znovu. */
    function drawRoute(cam, lineWidth, cityOpacity) {
      useWorld(cam);
      ctx.lineJoin = "round";

      if (cityOpacity > 0) {
        ctx.lineCap = "butt";
        ctx.globalAlpha = 0.22 * cityOpacity;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 0.16;
        ctx.setLineDash([1.2, 0.9]);
        ctx.beginPath();
        ctx.moveTo(-140, ROAD_Y);
        ctx.lineTo(90, ROAD_Y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.lineCap = "round";
      // Dlouhé rovinky mimo obrazovku se ořežou, jinak je GPU zpracovává zbytečně.
      const left = distanceAtX(-cam.x / cam.k) - 10;
      const right = LOOP_END + (view.width - cam.x) / cam.k - 41 + 10;
      const route = routeSlice(
        Math.max(p.tail, Math.min(left, LOOP_START - 20)),
        Math.min(p.s, Math.max(right, LOOP_END + 20)),
      );
      if (route.length) {
        ctx.beginPath();
        route.forEach(({ x, y }) => ctx.lineTo(x, y));
        ctx.strokeStyle = "#91f5ad";
        ctx.globalAlpha = 0.16;
        ctx.lineWidth = lineWidth * 2.6;
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
      if (p.rayGlow > 0) drawStops();
      if (p.ring > 0) {
        ctx.globalAlpha = p.ring;
        ctx.strokeStyle = "#91f5ad";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(BULB.x, BULB.y, p.reveal + 0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    /** Oficiální logo beze změny; odkrývá se jen ořezem, zvlášť znak a zvlášť název. */
    function drawLogo(cam) {
      if (p.reveal <= 0) return;
      const k = cam.k * pixelRatio;
      const { image, k: imageK } = levelFor(sprites.logo, k);
      const crestWidth = LOGO.crestWidth + 2;
      ctx.globalAlpha = 1;
      useWorld(cam);
      if (p.reveal < 56) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(BULB.x, BULB.y, p.reveal, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(image, 0, 0, crestWidth * imageK, image.height, 0, 0, crestWidth, LOGO.height);
        ctx.restore();
      } else if (p.name >= 1) {
        ctx.drawImage(image, 0, 0, LOGO.width, LOGO.height);
        return;
      } else {
        ctx.drawImage(image, 0, 0, crestWidth * imageK, image.height, 0, 0, crestWidth, LOGO.height);
      }
      if (p.name <= 0) return;

      // Název vyjíždí zpoza znaku s měkkou hranou: posune se a překryje přechodem do průhledna.
      const width = LOGO.width - NAME_X;
      const mask = nameCanvas.getContext("2d");
      mask.setTransform(1, 0, 0, 1, 0, 0);
      mask.globalCompositeOperation = "copy";
      mask.setTransform(imageK, 0, 0, imageK, 0, 0);
      mask.drawImage(
        image,
        NAME_X * imageK,
        0,
        width * imageK,
        image.height,
        (p.name - 1) * 16,
        0,
        width,
        LOGO.height,
      );
      mask.globalCompositeOperation = "destination-in";
      const edge = p.name * NAME_MASK;
      const fade = mask.createLinearGradient(edge - NAME_MASK * 0.16, 0, edge, 0);
      fade.addColorStop(0, "#000");
      fade.addColorStop(1, "rgb(0 0 0 / 0)");
      mask.fillStyle = fade;
      mask.fillRect(0, 0, nameCanvas.width / imageK, LOGO.height);
      ctx.drawImage(nameCanvas, 0, 0, width * imageK, image.height, NAME_X, 0, width, LOGO.height);
    }

    function renderSheet() {
      setOpacity(el.tone, p.tone);
      if (!docking) return;
      // Spodní hrana se při zvedání prohne jako látka a na konci se narovná.
      const bend = Math.sin(Math.PI * clamp01(p.sheet));
      setStyle(
        el.curtain,
        "transform",
        `translate3d(0, ${-(view.height - headerBox.bottom) * p.sheet}px, 0)`,
      );
      const [edge, fill] = el.caps;
      setStyle(edge, "transform", `translate3d(0, 5px, 0) scaleY(${bend})`);
      setStyle(fill, "transform", `scaleY(${bend})`);
      setOpacity(edge, bend);
    }

    function drawScene() {
      setOpacity(el.canvas, p.world);
      if (!sprites || p.world <= 0) return;
      const cityOpacity = clamp01(1 - p.zoom * 1.7);
      const signature = `${Object.values(p).join()},${cityOpacity > 0 ? tl.time() : 0}`;
      if (signature === drawn && !docking) return; // při výdrži loga se nic nepřekresluje
      if (logoOnly()) sizeCanvas(window.devicePixelRatio || 1);
      else sizeCanvas(rideRatio());
      drawn = signature;

      const cam = camera();
      // Tloušťka trasy se drží v pixelech, jinak by byla zblízka široká jako dálnice.
      const lineWidth = lerp(13, Math.max(5, cam.k * 1.7), clamp01(p.zoom)) / cam.k;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, el.canvas.width, el.canvas.height);
      drawCity(cam, cityOpacity);
      if (p.glow > 0) {
        useWorld(cam);
        ctx.globalAlpha = p.glow;
        ctx.translate(BULB.x, BULB.y);
        ctx.scale(78, 78);
        drawSprite(ctx, sprites.glow, 78 * cam.k * pixelRatio);
      }
      drawRoute(cam, lineWidth, cityOpacity);
      drawSign(cam);
      drawBus(cam, lineWidth);
      drawLogo(cam);
    }

    function render() {
      drawScene();
      renderSheet();
    }

    /** Jednorázové předvykreslení všech kreseb v rozlišení, ve kterém budou nejblíž kameře. */
    async function prepareSprites() {
      await null; // StrictMode ve vývoji komponentu hned odpojí a připojí znovu, první pokus se tak zahodí zadarmo
      if (finished) return null;
      const ratio = rideRatio();
      const fullRatio = window.devicePixelRatio || 1;
      const headerK = headerBox.logo?.width ? [(headerBox.logo.width / LOGO.width) * fullRatio] : [];
      const logo = await bakeLogo(
        "/brand/logo-white.svg",
        LOGO.width,
        LOGO.height,
        Math.max(crestShot().k * ratio, logoShot().k * fullRatio),
        headerK,
      );
      nameCanvas.width = Math.ceil((LOGO.width - NAME_X) * logo.levels[logo.levels.length - 1].k);
      nameCanvas.height = logo.levels[logo.levels.length - 1].image.height;
      if (reduced) return { logo, city: [], bus: [] };
      const defs = el.art.querySelector("defs").innerHTML;
      const k = closeUp().k * ratio;
      const [city, sign, bus, glow] = await Promise.all([
        Promise.all(
          [...el.art.querySelectorAll(".js-city")].map(async (svg, i) => {
            const { box, detail } = CITY_LAYERS[i];
            const full = await bakeSvg(svg, defs, k);
            // Široká vrstva narazí na největší velikost textury; blízký výřez se pak připraví zvlášť.
            const blurry = detail && full.levels[full.levels.length - 1].k < k * 0.8;
            return {
              full,
              detail: blurry ? await bakeSvg(svg, defs, k, [detail[0], box[1], detail[1], box[3]]) : null,
            };
          }),
        ),
        bakeSvg(el.art.querySelector(".js-sign"), defs, k * 1.05),
        Promise.all(
          [...el.art.querySelectorAll(".js-bus svg")].map(async (svg) => ({
            sprite: await bakeSvg(svg, defs, k * BUS_SCALE),
            role: [...svg.classList].find((name) => name.startsWith("js-")),
            inBody: Boolean(svg.closest(".js-body")),
          })),
        ),
        bakeGlow(512, GLOW),
      ]);
      return { logo, city, sign, bus, glow };
    }
    const spriteList = (set) =>
      set
        ? [
            set.logo,
            set.glow,
            set.sign,
            ...set.city.flatMap(({ full, detail }) => [full, detail]),
            ...set.bus.map(({ sprite }) => sprite),
          ].filter(Boolean)
        : [];

    /* ---------- předání skutečné hlavičce ---------- */
    const inerted = [...root.parentElement.children].filter((node) => node !== root && !node.inert);

    function startDock() {
      const rect = header?.getBoundingClientRect();
      // Hlavička není vidět (odrolovaná stránka) nebo na stránce není: scéna se jen prolne.
      if (!rect || !headerLogo || rect.bottom <= 0 || rect.top < 0) {
        tl.kill();
        skipTl?.kill();
        gsap.to(root, { opacity: 0, duration: 0.35, onComplete: finish });
        return false;
      }
      docking = true;
      measure();
      // Dál stačí horní plocha s pozadím skutečné hlavičky; samotnou hlavičku už nezakrývá.
      el.sheet.style.visibility = "hidden";
      el.caps.forEach((cap) => {
        cap.style.visibility = "inherit";
      });
      p.tone = 1;
      // Posunutý obsah nesmí na okamžik vyrobit posuvník a pohnout celým webem.
      const page = document.documentElement;
      if (page.scrollHeight <= page.clientHeight) {
        page.style.overflow = "hidden";
        overflowLocked = true;
      }
      gsap.set(headerLogo, { opacity: 0 });
      gsap.set(navLinks, { opacity: 0, y: -10 });
      if (main) gsap.set(main, { opacity: 0, y: 44 });
      return true;
    }

    function restoreSite() {
      gsap.killTweensOf([headerLogo, main, ...navLinks].filter(Boolean));
      gsap.set([headerLogo, main, ...navLinks].filter(Boolean), {
        clearProps: "opacity,transform,translate,rotate,scale,willChange",
      });
      if (overflowLocked) document.documentElement.style.overflow = "";
      inerted.forEach((node) => {
        node.inert = false;
      });
    }

    function finish() {
      if (finished) return;
      finished = true;
      restoreSite();
      onDone();
    }

    const safeRender = () => {
      if (finished) return;
      try {
        render();
      } catch (error) {
        console.error("Úvodní animace selhala, zobrazuji web.", error);
        tl.kill();
        finish();
      }
    };

    /** Společný závěr: plocha se zvedne, logo doletí, menu a obsah naskočí. */
    function addDock(timeline, at, duration, withLogo) {
      timeline.add(() => startDock(), at);
      timeline.to(p, { sheet: 1, duration, ease: "power2.inOut" }, at);
      if (withLogo) timeline.to(p, { dock: 1, duration, ease: "power2.inOut" }, at);
      else if (headerLogo)
        timeline.to(headerLogo, { opacity: 1, duration: duration * 0.5 }, at + duration * 0.5);
      if (main)
        timeline.to(
          main,
          { opacity: 1, y: 0, duration: duration * 0.72, ease: "power3.out" },
          at + duration * 0.4,
        );
      if (navLinks.length) {
        // Na mobilu je menu pod logem, proto počká, až kolem něj logo proletí.
        const below =
          headerLogo && navLinks[0].getBoundingClientRect().top >= headerLogo.getBoundingClientRect().bottom;
        const wait = below && withLogo;
        const navAt = at + duration * (wait ? 0.78 : 0.42);
        timeline.to(
          navLinks,
          { opacity: 1, y: 0, duration: duration * (wait ? 0.22 : 0.42), stagger: 0.05, ease: "power2.out" },
          navAt,
        );
      }
    }

    /* ---------- časová osa ---------- */
    const tl = gsap.timeline({ paused: true, onUpdate: safeRender, onComplete: finish });
    measure();

    if (reduced) {
      // Bez pohybu: hotové logo se krátce ukáže a celá plocha se prolne do webu.
      Object.assign(p, {
        s: ROUTE_LENGTH,
        tail: ROUTE_LENGTH,
        zoom: 1,
        lockup: 1,
        reveal: 56,
        name: 1,
        rayGlow: 0,
        world: 0,
      });
      tl.to(p, { world: 1, duration: 0.25, ease: "none" }, 0)
        .to(p, { world: 0, duration: 0.2, ease: "none" }, 0.85)
        .to(root, { opacity: 0, duration: 0.3, ease: "none" }, 1.05);
    } else {
      const crestK = crestShot().k;
      const close = closeUp();
      const start = distanceAtX(STOP_X - view.width / close.k / 2 - 22);
      // Klíčové okamžiky v sekundách
      const DEPART = 1.35;
      const LOOP_DONE = 3.1;
      const LOGO_DONE = 3.75;
      const DOCK = 4.55; // hotové logo tedy stojí 0,8 s
      const loopTime = LOOP_DONE - DEPART;
      // Odjezd naváže přesně na rychlost, kterou autobus opouští smyčku, a plynule zrychlí.
      const cruise = (LOOP_END - p.s) / (loopTime * (1 - RAMP / 2));
      const logo = logoShot();
      const exit = (view.width - logo.x) / logo.k - LOGO.crestWidth / 2 + 16; // za okraj i v záběru celého loga
      const exitTime = LOGO_DONE - LOOP_DONE;
      const carry = Math.min((cruise * exitTime) / exit, 1);
      const exitEase = (u) => carry * u + (1 - carry) * u ** 3;
      const stopS = p.s;
      p.s = start;
      p.tail = 0;

      // Svět se měkce rozsvítí, dokud je autobus ještě za okrajem.
      tl.fromTo(p, { world: 0 }, { world: 1, duration: 0.3, ease: "sine.out" }, 0);
      // 1. Příjezd: autobus klidně dojede, zhoupne se a zastaví.
      tl.to(p, { s: stopS, duration: 1.25, ease: "sine.out" }, 0);
      tl.to(p, { pan: 0, duration: 1.7, ease: "sine.out" }, 0);
      tl.to(p, { beam: 0.8, duration: 0.5, ease: "sine.out" }, 0.1);
      tl.to(p, { sign: 1, duration: 0.6, ease: "none" }, 0.5);
      tl.to(p, { pitch: 1.4, heave: 1.8, duration: 0.65, ease: "sine.inOut" }, 0.4);
      tl.to(p, { pitch: -0.3, heave: 0, duration: 0.3, ease: "sine.inOut" }, 1.05);
      // 2. Nápad: žárovka na střeše se rozsvítí, autobus přisedne a rozjede se.
      tl.to(p, { idea: 1, duration: 0.28, ease: "back.out(2)" }, 1.0);
      tl.to(p, { pitch: -1.9, heave: 2.2, duration: 0.4, ease: "sine.inOut" }, DEPART);
      tl.to(p, { pitch: 0, heave: 0, duration: 1.0, ease: "elastic.out(1, 0.6)" }, DEPART + 0.42);
      tl.to(p, { streaks: 0.75, duration: 0.35, ease: "sine.inOut" }, DEPART + 0.3);
      tl.to(p, { streaks: 0, duration: 0.4, ease: "sine.inOut" }, DEPART + 0.85);
      // 3. Dlouhé oddálení: z trasy se stane smyčka kolem znaku a zastávky naskakují jedna po druhé.
      tl.to(p, { s: LOOP_END, duration: loopTime, ease: rampEase }, DEPART);
      tl.to(p, { zoom: 1, duration: 1.7, ease: "sine.inOut" }, DEPART - 0.05);
      tl.to(p, { s: LOOP_END + exit, duration: exitTime, ease: exitEase }, LOOP_DONE);
      // 4. Zastávky přeskočí do paprsků, rozsvítí se oči a světlo odkryje znak.
      tl.set(p, { tail: LOOP_START - view.width / crestK }, 2.8);
      tl.to(p, { tail: LOOP_END + exit + 20, duration: 0.8, ease: "sine.inOut" }, 2.92);
      tl.to(p, { rays: 1, duration: 0.6, ease: "none" }, 2.84);
      tl.to(p, { reveal: 8.6, duration: 0.25, ease: "sine.out" }, 2.98);
      tl.to(p, { glow: 0.95, duration: 0.4, ease: "sine.out" }, 3.02);
      tl.to(p, { reveal: 56, duration: 0.42, ease: "sine.inOut" }, 3.24);
      tl.to(p, { ring: 0.9, duration: 0.14 }, 3.24);
      tl.to(p, { ring: 0, duration: 0.24 }, 3.5);
      // 5. Kamera ustoupí a zpoza znaku vyjede název. Pak logo 0,8 s stojí a záře dozní.
      tl.to(p, { lockup: 1, duration: LOGO_DONE - 3.25, ease: "sine.inOut" }, 3.25);
      tl.to(p, { name: 1, duration: LOGO_DONE - 3.44, ease: "sine.out" }, 3.44);
      tl.to(p, { rayGlow: 0, glow: 0, duration: 0.6, ease: "sine.inOut" }, 3.6);
      tl.to(p, { tone: 1, duration: 0.5, ease: "none" }, 3.55);
      tl.to(el.skip, { opacity: 0, duration: 0.3 }, 4.2);
      // 6. Plocha se promění v hlavičku.
      addDock(tl, DOCK, 0.95, true);
    }

    /* ---------- přeskočení a úklid ---------- */
    function skip() {
      if (finished || skipTl) return;
      if (docking || reduced) {
        tl.timeScale(3 * speed);
        return;
      }
      tl.pause();
      skipTl = gsap.timeline({ onUpdate: safeRender, onComplete: finish });
      skipTl.to(p, { world: 0, tone: 1, duration: 0.16, ease: "none" }, 0);
      skipTl.to(el.skip, { opacity: 0, duration: 0.1 }, 0);
      addDock(skipTl, 0.16, 0.45, false);
    }
    const onKeyDown = (event) => {
      if (event.key === "Escape") skip();
    };
    const stopScroll = (event) => event.preventDefault();

    const resizeObserver = new ResizeObserver(() => {
      measure();
      safeRender();
    });
    resizeObserver.observe(root);
    root.addEventListener("click", skip);
    root.addEventListener("wheel", stopScroll, { passive: false });
    window.addEventListener("keydown", onKeyDown);

    /**
     * Zahřátí GPU: první vykreslení každého druhu vrstvy trvá i 100 ms (překlad shaderů).
     * Klíčové okamžiky proto jednou proběhnou téměř průhledně, takže se nezaseknou při jízdě.
     */
    function warmUp(done) {
      const frames = reduced || document.hidden ? [] : [...WARM_UP];
      const deadline = performance.now() + WARM_UP_LIMIT_MS;
      const next = () => {
        if (finished || skipTl) return;
        if (frames.length && performance.now() < deadline) {
          tl.seek(frames.shift());
          p.world = 0.004; // nejvýš 1 z 255 odstínů: okem neviditelné, GPU přesto kreslí
          p.tone = 0; // plocha nesmí při zahřívání změnit barvu
          safeRender();
          requestAnimationFrame(next);
          return;
        }
        tl.seek(0);
        if (!reduced) p.world = 0.004;
        safeRender();
        // Pár snímků na to, aby GPU ještě neviditelně dokreslilo úvodní záběr v plné velikosti.
        let wait = 4;
        const settle = () => {
          if (finished || skipTl) return;
          wait -= 1;
          if (wait > 0) requestAnimationFrame(settle);
          else done();
        };
        requestAnimationFrame(settle);
      };
      requestAnimationFrame(next);
    }

    // Na kartě otevřené na pozadí počkáme, až ji uživatel opravdu uvidí.
    let watchdog;
    const play = () => {
      if (document.hidden || finished) return;
      document.removeEventListener("visibilitychange", play);
      watchdog = window.setTimeout(finish, WATCHDOG_MS / Math.min(speed, 1));
      tl.timeScale(speed).play();
    };

    inerted.forEach((node) => {
      node.inert = true;
    });
    if (main && !reduced) main.style.willChange = "transform, opacity"; // vrstva obsahu je připravená dopředu
    safeRender();
    root.style.visibility = "visible";
    onReady(); // vlastní plocha už kryje web, dočasnou z index.html lze odebrat
    try {
      sessionStorage.setItem("campus-intro", "1");
    } catch {
      /* úložiště nemusí být dostupné */
    }

    // Po jednorázovém zaseknutí (např. načítání stránky) animace naváže, místo aby poskočila dopředu.
    gsap.ticker.lagSmoothing(80, 20);
    const limit = new Promise((_, reject) => {
      window.setTimeout(() => reject(new Error("Příprava kreseb trvala příliš dlouho")), PREPARE_LIMIT_MS);
    });
    Promise.race([
      prepareSprites().then((set) => {
        if (finished) releaseSprites(spriteList(set));
        else sprites = set;
      }),
      limit,
    ])
      .then(() => {
        if (finished || skipTl) return;
        if (freezeAt !== null) {
          tl.seek(freezeAt, false);
          safeRender();
          return;
        }
        warmUp(() => {
          document.addEventListener("visibilitychange", play);
          play();
        });
      })
      .catch((error) => {
        console.warn("Úvodní animaci nelze připravit, zobrazuji web.", error);
        skip();
      });

    return () => {
      finished = true;
      window.clearTimeout(watchdog);
      tl.kill();
      skipTl?.kill();
      gsap.killTweensOf([p, root, el.skip]);
      resizeObserver.disconnect();
      root.removeEventListener("click", skip);
      root.removeEventListener("wheel", stopScroll);
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", play);
      restoreSite();
      gsap.ticker.lagSmoothing(500, 33); // výchozí hodnoty GSAP
      releaseSprites(spriteList(sprites));
    };
  }, [speed, freezeAt, onReady, onDone]);

  return (
    <div ref={rootRef} className="site-intro">
      <div className="site-intro__backdrop" ref={copyHeaderBackground}>
        <div className="site-intro__curtain">
          {/* prohnutá spodní hrana: zelená linka a přes ni plocha v barvách hlavičky */}
          {["edge", "fill"].map((part) => (
            <svg
              key={part}
              className={`site-intro__cap site-intro__cap--${part}`}
              viewBox="0 0 100 50"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M0 0Q25 50 50 50H50.1V0Z" />
              <path d="M50 0V50Q75 50 100 0Z" />
            </svg>
          ))}
          <div className="site-intro__sheet" />
          <div className="site-intro__tone" />
        </div>
      </div>

      <canvas className="site-intro__canvas" aria-hidden="true" />

      {/* Předlohy kreseb: samy se nezobrazují, před startem se z nich vytvoří bitmapy. */}
      <div className="site-intro__art" aria-hidden="true">
        <svg>
          <defs>
            <BusDefs />
            <SceneryDefs />
          </defs>
        </svg>
        {CITY_LAYERS.map(({ box, Art }, i) => (
          <svg key={i} className="js-city" viewBox={box.join(" ")}>
            <Art />
          </svg>
        ))}
        <svg className="js-sign" viewBox={SIGN_BOX.join(" ")}>
          <Sign />
        </svg>
        <div className="js-bus">
          <IntroBus />
        </div>
      </div>
      <button type="button" className="site-intro__skip">
        Přeskočit
      </button>
    </div>
  );
}

/** Na mobilu má hlavička jednu barvu, proto si plocha před proměnou vezme její skutečné pozadí. */
function copyHeaderBackground(node) {
  const header = document.querySelector(".site-header");
  if (!node || !header) return;
  const { backgroundImage, backgroundColor } = getComputedStyle(header);
  if (backgroundImage !== "none") return; // půlené pozadí má plocha už ze stylů
  node.style.setProperty("--intro-left", backgroundColor);
  node.style.setProperty("--intro-right", backgroundColor);
}
