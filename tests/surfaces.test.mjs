// Run against the production build with node --test tests/surfaces.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";
import sharp from "sharp";

test("八组观测对照改变三维画面，可用键盘原位还原", async (t) => {
  const server = await preview({ preview: { host: "127.0.0.1", port: 46126 } });
  t.after(() => server.close());
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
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
  page.setDefaultTimeout(10000);
  await page.goto(server.resolvedUrls.local[0], { timeout: 60000 });
  await page
    .getByRole("button", { name: "宇宙之旅", exact: true })
    .waitFor({ timeout: 60000 });
  const frame = async () =>
    sharp(
      await page.screenshot({
        clip: { x: 60, y: 112, width: 270, height: 245 },
      }),
    )
      .removeAlpha()
      .raw()
      .toBuffer();
  const difference = (a, b) =>
    a.reduce((sum, x, i) => sum + Math.abs(x - b[i]), 0) / a.length;
  for (const name of [
    "太阳",
    "月球",
    "水星",
    "金星",
    "火星",
    "土星",
    "天王星",
    "海王星",
  ]) {
    await page.keyboard.press("/");
    const search = page.getByRole("textbox");
    await search.fill(name);
    await search.press("Enter");
    const panel = page.getByRole("group", { name: name + "观测对照" });
    const controls = panel.getByRole("button");
    await controls.first().waitFor();
    assert.equal(await controls.first().getAttribute("aria-pressed"), "true");
    // Wait for both the local maps and the first shaded frame.
    let image,
      stable = false;
    for (let i = 0; i < 25; i++) {
      const a = await frame();
      if (
        image &&
        image.equals(a) &&
        a.some((x) => x > 145) &&
        a.reduce((s, x) => s + x, 0) / a.length > 18
      ) {
        stable = true;
        break;
      }
      image = a;
      await page.waitForTimeout(100);
    }
    assert.ok(stable, name + " 未完成加载");
    const rect = await controls.last().boundingBox();
    assert.ok(
      rect.height >= 44 &&
        rect.x + rect.width <= 390 &&
        rect.y + rect.height <= 844,
      name,
    );
    await controls.last().press("Enter");
    assert.equal(await controls.last().getAttribute("aria-pressed"), "true");
    const alternate = await frame();
    assert.ok(difference(image, alternate) > 1.0, name + " 对照没有改变天体");
    await controls.first().press("Enter");
    assert.ok(
      difference(image, await frame()) < 0.35,
      name + " 没有回到同一机位与时刻",
    );
  }
  assert.deepEqual(errors, []);
});
