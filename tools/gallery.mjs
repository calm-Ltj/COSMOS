import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdirSync, readFileSync } from "node:fs";
import sharp from "sharp";
const [folder = ".qa/bodies", dist = "dist"] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
const ids = [
  ...readFileSync("src/catalog.ts", "utf8").matchAll(
    /entry\(\s*"([a-z0-9]+)",\s*"([^"]+)"/g,
  ),
];
const server = await preview({
  build: { outDir: dist },
  preview: { host: "127.0.0.1", port: 44251 },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 960, height: 640 },
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
try {
  await page.goto(server.resolvedUrls.local[0]);
  const tiles = [];
  for (const [i, [, id, name]] of ids.entries()) {
    await page
      .getByRole("button", { name: "搜索天体", exact: true })
      .first()
      .click();
    const query = page.getByRole("textbox").first();
    await query.fill(name);
    await query.press("Enter");
    await page
      .getByRole("heading", { name, exact: true })
      .first()
      .waitFor({ timeout: 7000 });
    await page.keyboard.press("h");
    await page.waitForTimeout(650);
    const frame = await page.screenshot({
      path: folder + "/" + id + ".jpg",
      quality: 95,
    });
    if (process.argv.includes("--motion")) {
      const capture = () =>
        page.screenshot({ clip: { x: 290, y: 180, width: 380, height: 280 } });
      const start = await capture();
      await page.keyboard.press("Space");
      await page.waitForTimeout(850);
      await page.keyboard.press("Space");
      await page.waitForTimeout(150);
      const stop = await capture();
      if (start.equals(stop)) errors.push(name + " 播放时画面未变化");
      await page.waitForTimeout(220);
      if (!stop.equals(await capture())) errors.push(name + " 暂停后仍有变化");
    }
    tiles.push({
      input: await sharp(frame).resize(300, 200).toBuffer(),
      left: (i % 5) * 300,
      top: Math.floor(i / 5) * 200,
    });
    await page.keyboard.press("h");
  }
  await sharp({
    create: { width: 1500, height: 1000, channels: 3, background: "black" },
  })
    .composite(tiles)
    .jpeg({ quality: 95 })
    .toFile(folder + "/gallery.jpg");
  console.log(ids.length, errors.slice(0, 25));
  if (errors.length || ids.length !== 25) process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
