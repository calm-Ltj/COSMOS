// Input: Hubble OPAL global map, 2019. See the credit accompanying the exports.
import sharp from "sharp";
const width = 3600,
  height = 1800;
const rgb = await sharp(process.argv[2])
  .removeAlpha()
  .toColourspace("srgb")
  .raw()
  .toBuffer();
if (rgb.length !== width * height * 3)
  throw Error("Expected the original 3600 × 1800 map");
for (let y = 0; y < height; y++) {
  const edge = Math.min(y, height - 1 - y);
  if (edge >= 170) continue;
  // Blend toward the zonal mean near each pole. OPAL ends at 80°.
  const sample = y < height / 2 ? Math.max(146, y) : Math.min(1653, y);
  const row = rgb.subarray(sample * width * 3, (sample + 1) * width * 3);
  const mean = [0, 0, 0];
  for (let i = 0; i < row.length; i++) mean[i % 3] += row[i] / width;
  for (let i = 0; i < row.length; i++) {
    const t = Math.min(1, edge / 146);
    rgb[y * width * 3 + i] = Math.round(
      (mean[i % 3] * (1 - t) + row[i] * t) * (0.67 + 0.33 * t),
    );
  }
}
for (const size of [1024, 2048, 3600]) {
  await sharp(rgb, { raw: { width, height, channels: 3 } })
    .resize(size)
    .sharpen({ sigma: 1.15, m1: 1, m2: 1.8 })
    .webp({ quality: 94 })
    .toFile("public/assets/planets/jupiter-opal-" + size + ".webp");
}
