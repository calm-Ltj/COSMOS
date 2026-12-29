// Offline conversion of the PDS and USGS grids listed in sources.md.
// Usage: node tools/relief.mjs mars mercury
import { readFile, stat } from "node:fs/promises";
import sharp from "sharp";

const folder = "tools/planet-downloads/";
const width = 5760;
const height = width / 2;
const raw = { width, height, channels: 1 };
async function mars() {
  // MOLA MEGDR topography in signed big-endian metres from the areoid.
  const grid = await readFile(folder + "megt90n000eb.img");
  if (grid.length !== 2 * width * height) throw Error("Invalid MEGDR size");
  const pixels = Buffer.alloc(width * height);
  for (let i = 0; i < pixels.length; i++) {
    pixels[i] = Math.round((grid.readInt16BE(2 * i) + 8400) * (255 / 30000));
  }
  return pixels;
}

async function mercury() {
  // GDAL scale = 0.5 metres/count, offset = 0. Map ±6000 m to 8 bits.
  const file = folder + "Mercury_Messenger_USGS_DEM_Global_665m_v2.tif";
  if ((await stat(file)).size !== 530934581)
    throw Error("Expected the USGS v2 GeoTIFF");
  // Shift the signed heights before libvips converts to unsigned grey16.
  const grid = await sharp(file, { limitInputPixels: false })
    .linear(0.5, 6000)
    .toColourspace("grey16")
    .raw({ depth: "ushort" })
    .toBuffer();
  const pixels = Buffer.alloc(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let j = 0; j < 4; j++) {
        const start = ((4 * y + j) * width + x) * 8;
        for (let k = 0; k < 8; k += 2) sum += grid.readUInt16LE(start + k);
      }
      pixels[y * width + x] = Math.min(
        255,
        Math.round(sum * (255 / (16 * 12000))),
      );
    }
  }
  return pixels;
}

for (const key of process.argv.slice(2)) {
  const data = await { mars, mercury }[key]();
  // The grids start at 0° E. The colour maps start at 180° E.
  const row = Buffer.alloc(width);
  for (let i = 0; i < data.length; i += width) {
    data.copy(row, 0, i, i + width);
    row.copy(data, i, width / 2);
    row.copy(data, i + width / 2, 0, width / 2);
  }
  for (const size of [1024, 2048, 4096]) {
    const output = "public/assets/planets/" + key + "-height-" + size + ".webp";
    const info = await sharp(data, { raw })
      .resize(size)
      .webp({ quality: 98, effort: 5 })
      .toFile(output);
    console.log(output, info.size);
  }
}
