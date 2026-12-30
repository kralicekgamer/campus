/*
 * Předvykreslení kreseb. Každé SVG se před startem jednou převede na bitmapy v několika velikostech
 * (po polovinách). Během animace se už žádné SVG nevykresluje, jen se skládají hotové obrázky.
 */
const MAX_SPRITE_PX = 4096; // bezpečná velikost textury i na telefonech
const MIN_SPRITE_PX = 40;

async function imageFromMarkup(markup) {
  const url = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Načte SVG soubor beze změny kresby, jen mu pro plátno doplní rozměr. */
async function imageFromFile(path, width, height) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Nelze načíst ${path}`);
  const text = await response.text();
  return imageFromMarkup(text.replace("<svg ", `<svg width="${width}" height="${height}" `));
}

function createCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  return [canvas, ctx];
}

/** Sprite = { box, levels }, kde k je počet pixelů bitmapy na jednotku kresby. */
async function bake(box, k, paint, extraK = []) {
  const [, , width, height] = box;
  const top = Math.min(k, MAX_SPRITE_PX / width, MAX_SPRITE_PX / height);
  const canvases = [];
  let previous = null;
  for (let scale = top; !previous || Math.max(width, height) * scale > MIN_SPRITE_PX; scale /= 2) {
    const [canvas, ctx] = createCanvas(width * scale, height * scale);
    if (previous) ctx.drawImage(previous, 0, 0, canvas.width, canvas.height);
    else paint(ctx, canvas);
    canvases.push({ k: scale, canvas });
    previous = canvas;
  }
  for (const scale of extraK) {
    const [canvas, ctx] = createCanvas(width * scale, height * scale);
    paint(ctx, canvas);
    canvases.push({ k: scale, canvas });
  }
  const levels = await Promise.all(
    canvases.map(async ({ k: scale, canvas }) => ({
      k: scale,
      image: window.createImageBitmap ? await createImageBitmap(canvas) : canvas,
    })),
  );
  return { box, levels: levels.sort((a, b) => a.k - b.k) };
}

/** Text se kreslí písmem stránky; v SVG převedeném na obrázek by Dosis nebyl k dispozici. */
function paintText(ctx, node) {
  const number = (name) => Number(node.getAttribute(name));
  const spacing = number("letter-spacing");
  ctx.font = `${node.getAttribute("font-weight")} ${number("font-size")}px Dosis, sans-serif`;
  ctx.fillStyle = node.getAttribute("fill");
  const letters = [...node.textContent.trim()];
  const widths = letters.map((letter) => ctx.measureText(letter).width + spacing);
  let x = number("x") - widths.reduce((sum, width) => sum + width, 0) / 2;
  letters.forEach((letter, i) => {
    ctx.fillText(letter, x, number("y"));
    x += widths[i];
  });
}

/** Převede vykreslený <svg> prvek (nebo jeho výřez box) na sprite. */
export async function bakeSvg(svg, defs, k, box = svg.getAttribute("viewBox").split(" ").map(Number)) {
  const [x, y, width, height] = box;
  const copy = svg.cloneNode(true);
  const texts = [...copy.querySelectorAll("text")];
  const pictures = [...copy.querySelectorAll("image")];
  [...texts, ...pictures].forEach((node) => node.remove());
  const image = await imageFromMarkup(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${box.join(" ")}"><defs>${defs}</defs>${copy.innerHTML}</svg>`,
  );
  const loaded = await Promise.all(
    pictures.map(async (node) => {
      const rect = ["x", "y", "width", "height"].map((name) => Number(node.getAttribute(name)));
      // zachovat poměr stran jako <image> (výchozí xMidYMid meet)
      const file = await imageFromFile(node.getAttribute("href"), 82.44, 90.22);
      const scale = Math.min(rect[2] / 82.44, rect[3] / 90.22);
      const size = [82.44 * scale, 90.22 * scale];
      return [file, rect[0] + (rect[2] - size[0]) / 2, rect[1] + (rect[3] - size[1]) / 2, ...size];
    }),
  );
  if (texts.length) await document.fonts.load("700 20px Dosis").catch(() => {});
  return bake(box, k, (ctx, canvas) => {
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    ctx.setTransform(
      canvas.width / width,
      0,
      0,
      canvas.height / height,
      (-x * canvas.width) / width,
      (-y * canvas.height) / height,
    );
    loaded.forEach((args) => ctx.drawImage(...args));
    texts.forEach((node) => paintText(ctx, node));
  });
}

/** Oficiální logo; extraK přidá velikost přesně podle hlavičky, aby dosednutí bylo ostré. */
export async function bakeLogo(path, width, height, k, extraK) {
  const image = await imageFromFile(path, width, height);
  return bake(
    [0, 0, width, height],
    k,
    (ctx, canvas) => ctx.drawImage(image, 0, 0, canvas.width, canvas.height),
    extraK,
  );
}

/** Měkká záře. */
export function bakeGlow(size, stops) {
  return bake([-1, -1, 2, 2], size / 2, (ctx, canvas) => {
    const r = canvas.width / 2;
    const gradient = ctx.createRadialGradient(r, r, 0, r, r, r);
    stops.forEach(([offset, color]) => gradient.addColorStop(offset, color));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  });
}

/** Nejmenší bitmapa, která na potřebnou velikost ještě stačí. */
export function levelFor(sprite, k) {
  return sprite.levels.find((level) => level.k >= k * 0.97) ?? sprite.levels[sprite.levels.length - 1];
}

export function drawSprite(ctx, sprite, k) {
  const [x, y, width, height] = sprite.box;
  ctx.drawImage(levelFor(sprite, k).image, x, y, width, height);
}

export function releaseSprites(sprites) {
  sprites.forEach((sprite) => sprite.levels.forEach(({ image }) => image.close?.()));
}
