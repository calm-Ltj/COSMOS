// A periodic field of bright convective cells with intergranular lanes.
// Generated once so a close-up doesn't need a Voronoi search per fragment.
import sharp from "sharp";

const size = 512,
  cells = 63;
let seed = 5472;
const random = () =>
  (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
const centres = Array.from({ length: cells * cells }, () => [
  random(),
  random(),
  random(),
]);
const field = Buffer.alloc(size * size);
for (let y = 0; y < size; y++)
  for (let x = 0; x < size; x++) {
    const u = (x * cells) / size,
      v = (y * cells) / size;
    let nearest = 10,
      second = 10,
      temp = 0;
    for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
      for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
        const [a, b, heat] =
          centres[((j + cells) % cells) * cells + ((i + cells) % cells)];
        const r = Math.hypot(u - i - a, v - j - b);
        if (r < nearest) {
          second = nearest;
          nearest = r;
          temp = heat;
        } else if (r < second) second = r;
      }
    }
    const lane = 1 - Math.exp(-8 * (second - nearest));
    field[y * size + x] = Math.round(
      255 *
        (0.11 +
          0.33 * lane +
          0.24 * temp +
          0.21 * Math.exp(-4 * nearest * nearest) +
          0.1 * random()),
    );
  }
await sharp(field, { raw: { width: size, height: size, channels: 1 } })
  .webp({ quality: 91 })
  .toFile("public/assets/planets/granules.webp");
