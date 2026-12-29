// After updating scenes: npm run build, node tools/exhibits.mjs [earth saturn ...], npm run build.
// Snapshot only the UI previews. The textures and scene source stay untouched.
import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const folder = new URL("../public/exhibits/", import.meta.url);
await mkdir(new URL("lighting/", folder), { recursive: true });
const files = (await readdir(folder)).filter((name) => name.endsWith(".jpg"));
const targets = process.argv.slice(2);
const selection = targets.length ? targets.map((id) => id + ".jpg") : files;
if (selection.some((name) => !files.includes(name)))
  throw new Error("Unknown exhibit ID");

const server = await preview({ preview: { host: "127.0.0.1", port: 46521 } });
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({
    viewport: { width: 1060, height: 560 },
    reducedMotion: "reduce",
  });
  await page.addInitScript(() =>
    localStorage.setItem("cosmos.v3.quality", "2"),
  );
  const clip = { x: 230, y: 38, width: 600, height: 484 };
  async function capture(file) {
    let previous;
    for (let i = 0; i < 20; i++) {
      await page.waitForTimeout(350);
      const image = await page.screenshot({ type: "jpeg", quality: 91, clip });
      if (previous?.equals(image) && (await sharp(image).stats()).entropy > 1) {
        await writeFile(new URL(file, folder), image);
        console.log(file);
        return;
      }
      previous = image;
    }
    throw new Error("Preview did not settle for " + file);
  }
  for (const file of selection) {
    const id = file.slice(0, -4);
    await page.goto(server.resolvedUrls.local[0] + "?body=" + id);
    await page.locator(".title").waitFor();
    await page.keyboard.press("h");
    await page.locator(".restore").waitFor();
    await page.locator(".loading").waitFor({ state: "hidden" });
    await capture(file);
    // The WebGL-free atlas compares the same two lighting conditions.
    if (["mercury", "moon", "saturn", "sun"].includes(id)) {
      await page.keyboard.press("h");
      await page.locator(".comparison-view button").last().click();
      await page.keyboard.press("h");
      await page.locator(".restore").waitFor();
      await capture("lighting/" + file);
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
