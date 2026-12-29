// Natural Earth, public-domain 1:50m land geometry via world-atlas.
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";
import { feature } from "topojson-client";
const atlas = JSON.parse(
  readFileSync("node_modules/world-atlas/land-50m.json", "utf8"),
);
const w = 2048,
  h = w / 2;
const pixels = Buffer.alloc((w + 1) * h);
const project = ([lon, lat]) => [
  ((lon + 180) * w) / 360,
  ((90 - lat) * h) / 180,
];
// Even-odd scan conversion into a one-channel equirectangular mask.
for (const f of feature(atlas, atlas.objects.land).features) {
  const { coordinates, type } = f.geometry;
  for (const polygon of type === "MultiPolygon" ? coordinates : [coordinates]) {
    const rows = new Map();
    for (const ring of polygon) {
      let a = project(ring.at(-1));
      for (const pt of ring) {
        const b = project(pt);
        for (
          let y = Math.round(Math.min(a[1], b[1]));
          y < Math.round(Math.max(a[1], b[1]));
          y++
        ) {
          if (!rows.has(y)) rows.set(y, []);
          rows
            .get(y)
            .push(
              Math.round(
                a[0] + ((b[0] - a[0]) * (y + 0.5 - a[1])) / (b[1] - a[1]),
              ),
            );
        }
        a = b;
      }
    }
    for (const [y, line] of rows) {
      line.sort((a, b) => a - b);
      const start = (w + 1) * y + 1;
      for (let i = 0; i < line.length - 1; i += 2)
        pixels.fill(255, start + line[i], start + line[i + 1]);
    }
  }
}
function word(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data = Buffer.alloc(0)) {
  const b = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([word(data.length), b, word(crc32(b))]);
}
writeFileSync(
  "public/coast.png",
  Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk(
      "IHDR",
      Buffer.concat([word(w), word(h), Buffer.from([8, 0, 0, 0, 0])]),
    ),
    chunk("IDAT", deflateSync(pixels)),
    chunk("IEND"),
  ]),
);
