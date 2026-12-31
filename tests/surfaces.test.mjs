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
  // React and the on-demand WebGL canvas commit separately. Capture the
  // shaded frame after the browser has presented the changed controls.
  const frame = async () => {
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => resolve(true)),
          ),
        ),
    );
    return sharp(
      await page.screenshot({
        clip: { x: 60, y: 112, width: 270, height: 245 },
      }),
    )
      .removeAlpha()
      .raw()
      .toBuffer();
  };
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
  // Measure rendered pixels as well as the readout. Rotating a texture under
  // a camera-mounted light must not pass this check.
  await page.keyboard.press("/");
  await page.getByRole("textbox").fill("地球");
  await page.getByRole("textbox").press("Enter");
  const phase = page.locator("#lit-fraction");
  await page.waitForFunction(
    () => document.querySelector("#lit-fraction")?.textContent === "71%",
  );
  const brightness = async () => {
    const pixels = await frame();
    return pixels.reduce((sum, v) => sum + v, 0) / pixels.length;
  };
  const initial = await brightness();
  async function drag(from, to) {
    await page.mouse.move(from, 245);
    await page.mouse.down();
    await page.mouse.move(to, 245, { steps: 5 });
    await page.mouse.up();
    return brightness();
  }
  const bright = await drag(140, 345);
  assert.ok(parseInt(await phase.innerText()) > 90);
  const dark = await drag(345, 16);
  assert.ok(parseInt(await phase.innerText()) < 45);
  assert.ok(
    bright > initial && dark < initial * 0.7,
    JSON.stringify({ bright, initial, dark }),
  );
  await page.keyboard.press("r");
  await page.locator(".lightDial summary").click();
  const angle = page.getByRole("slider", { name: /光源偏转/ });
  await angle.press("End");
  await page.waitForFunction(
    () => document.querySelector("#lit-fraction").textContent === "29%",
  );
  await page.getByRole("button", { name: "跟随太阳" }).click();
  assert.ok(await angle.isDisabled());
  await page.getByRole("button", { name: "复原", exact: true }).click();
  await page.keyboard.press("Escape");
  assert.ok(Math.abs((await brightness()) - initial) < 1);
  assert.deepEqual(errors, []);
});
