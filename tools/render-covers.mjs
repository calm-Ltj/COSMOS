import sharp from "sharp";
import { mkdirSync } from "node:fs";
mkdirSync("public/cover", { recursive: true });
let seed = 431;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = (x) => Math.min(255, Math.max(0, x));
const load = (name) =>
  sharp("public/assets/planets/" + name + ".webp")
    .ensureAlpha()
    .raw()
    .toBuffer();
const rings = await load("rings-2048");
for (const id of ["saturn", "mars", "jupiter", "earth"]) {
  const sat = id === "saturn",
    earth = id === "earth",
    tex = await load(id + "-4096"),
    cloud = earth && (await load("clouds-4096"));
  const r = 540,
    w = sat ? 2750 : 1120,
    h = sat ? 1720 : 1120,
    p = Buffer.alloc(w * h * 4);
  const tilt = sat ? 0.388 : 0.21,
    st = Math.sin(tilt),
    ct = Math.cos(tilt),
    s = 0.315,
    c = Math.sqrt(1 - s * s);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = (i - w / 2) / r,
        y = (j - h / 2) / r,
        u = x * ct - y * st,
        v = x * st + y * ct;
      const z2 = 1 - u * u - (v * v) / (sat ? 0.84 : 1),
        a = 4 * (j * w + i);
      if (z2 > 0) {
        const z = Math.sqrt(z2),
          lat = Math.asin(
            Math.max(-1, Math.min(1, (v * c) / (sat ? 0.916 : 1) - z * s)),
          );
        const k =
          4 *
          (Math.floor((0.5 + lat / Math.PI) * 2047) * 4096 +
            Math.floor((0.5 + Math.atan2(u, z * c + v * s) / 6.2832) * 4096));
        const light = -0.82 * u - 0.54 * v + 0.16 * z;
        let lit = 0.028 + 0.98 * Math.pow(Math.max(0, light), 0.56);
        if (sat && v * c > z * s) {
          const t = (v * c - z * s) / (0.54 * c + 0.16 * s),
            d = Math.hypot(
              u - 0.82 * t,
              (v - 0.54 * t) * s + (z + 0.16 * t) * c,
            );
          if (d > 1.18 && d < 2.29)
            lit *=
              1 - (0.83 * rings[4 * Math.floor((d - 1.18) * 1844) + 3]) / 255;
        }
        const haze =
            Math.pow(1 - z, 3) * Math.max(0, light + 0.25) * (earth ? 180 : 33),
          noise = rand() * 5 - 2;
        for (let b = 0; b < 3; b++) {
          let val = tex[k + b];
          if (sat) val = (val - 190) * 1.38 + 190 - b * 6;
          if (earth) val += (cloud[k] * (255 - val)) / 255;
          p[a + b] = clamp(
            (val + noise) * lit + haze * (earth ? 0.3 + b * 0.42 : 1) + b * 2,
          );
        }
        p[a + 3] = 255;
      }
      if (!sat || (v < 0 && z2 > 0)) continue;
      const d = Math.hypot(u, v / s);
      if (d < 1.18 || d >= 2.3) continue;
      const k = 4 * Math.floor(((d - 1.18) * 2048) / 1.12);
      const alpha = rings[k + 3] / 255;
      if (!alpha) continue;
      const t = Math.max(0, 0.82 * u + 0.54 * v - (0.16 * v * c) / s);
      const shadow =
        Math.hypot(
          u - 0.82 * t,
          (v - 0.54 * t) / 0.916,
          (v * c) / s + 0.16 * t,
        ) < 1;
      const light = (shadow ? 0.105 : 1.19) * (1 + rand() * 0.08);
      for (let b = 0; b < 3; b++) {
        const col = clamp((rings[k + b] + 23 - b * 5) * light + 4);
        p[a + b] = z2 > 0 ? col * alpha + p[a + b] * (1 - alpha) : col;
      }
      p[a + 3] = z2 > 0 ? 255 : 255 * alpha;
    }
  await sharp(p, { raw: { width: w, height: h, channels: 4 } })
    .webp({ quality: 94 })
    .toFile("public/cover/" + id + ".webp");
}
// A seeded dust field keeps the large background stable across visits.
const width = 2400,
  height = 1400,
  sky = Buffer.alloc(width * height * 3);
const grid = Float32Array.from({ length: 65536 }, rand);
function noise(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = i + j * 256;
  let a = x - i,
    b = y - j;
  a *= a * (3 - 2 * a);
  b *= b * (3 - 2 * b);
  return (
    (grid[k & 65535] * (1 - a) + grid[(k + 1) & 65535] * a) * (1 - b) +
    (grid[(k + 256) & 65535] * (1 - a) + grid[(k + 257) & 65535] * a) * b
  );
}
for (let y = 0; y < height; y++)
  for (let x = 0; x < width; x++) {
    let f = 0;
    for (let l = 1; l < 512; l *= 2)
      f += (noise((x * l) / 410, (y * l) / 370) - 0.5) / Math.pow(l, 0.47);
    const v = (y + x * 0.39 - 1190) / 370 + f * 0.47;
    const density = Math.exp(-v * v) * Math.pow(Math.max(0, 1 + f), 3);
    const glow = Math.exp(-(((x - 1600) / 970) ** 2 + ((y - 640) / 560) ** 2));
    const grain = rand() * 4;
    for (let b = 0; b < 3; b++)
      sky[(y * width + x) * 3 + b] = clamp(
        [3, 5, 11][b] +
          grain +
          [8, 14, 24][b] * glow +
          [10, 13, 19][b] * density,
      );
  }
for (let i = 0; i < 13500; i++) {
  const x = 8 + Math.floor(rand() * (width - 16)),
    y = 8 + Math.floor(rand() * (height - 16)),
    q = rand() ** 6,
    r = 0.35 + q * 0.83;
  for (let j = -7; j <= 7; j++)
    for (let k = -7; k <= 7; k++) {
      const z = j * j + k * k,
        a =
          (42 + q * 215) *
          (Math.exp(-z / (r * r)) + 0.15 * q * Math.exp(-z / 15));
      for (let b = 0; b < 3; b++) {
        const t = ((y + j) * width + x + k) * 3 + b;
        sky[t] = clamp(sky[t] + a * (0.85 + b * 0.08));
      }
    }
}
await sharp(sky, { raw: { width, height, channels: 3 } })
  .webp({ quality: 90 })
  .toFile("public/cover/sky.webp");
