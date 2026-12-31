// Run against a production build. Compare pixels inside the scene, away from UI.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";
import sharp from "sharp";

test("桌面观测保留机位，深空场景锁定镜头但允许播放", async (t) => {
  const server = await preview({ preview: { host: "127.0.0.1", port: 46152 } });
  t.after(() => server.close());
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click({ timeout: 5000 });
  const frame = async () =>
    sharp(
      await page.screenshot({
        clip: { x: 218, y: 206, width: 386, height: 364 },
      }),
    )
      .removeAlpha()
      .raw()
      .toBuffer();
  const delta = (a, b) =>
    a.reduce((v, x, i) => v + Math.abs(x - b[i]), 0) / a.length;
  async function drag() {
    await page.mouse.move(280, 350);
    await page.mouse.down();
    await page.mouse.move(522, 413, { steps: 5 });
    await page.mouse.up();
  }
  async function open(id) {
    await page.goto(server.resolvedUrls.local[0] + "?body=" + id, {
      waitUntil: "networkidle",
    });
    await page.locator(".loading").waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.fonts.status === "loaded");
    await page.waitForTimeout(500);
    const data = page.locator(".briefing > dl");
    assert.ok(
      (await data.boundingBox()).y + (await data.boundingBox()).height <=
        (await page.locator(".actions").boundingBox()).y + 1,
      id + " 参数被遮挡",
    );
    await page.locator(".extended summary").click();
    assert.ok((await page.locator(".extended dd").count()) >= 4);
    assert.ok(
      (await page.locator(".research a[href^='https://']").count()) >= 1,
    );
  }
  for (const id of ["earth", "moon", "mars", "saturn", "jupiter"]) {
    await open(id);
    const phase = page.locator("#lit-fraction");
    const before = await phase.innerText();
    await drag();
    const after = await phase.innerText();
    assert.notEqual(before, after, id);
    const night = await frame();
    await click("全貌观察");
    const fill = await frame();
    assert.ok(delta(night, fill) > 4, id + " 柔光未生效");
    await click("收起资料");
    await click("显示资料");
    assert.equal(await button("全貌观察").getAttribute("aria-pressed"), "true");
    await click("全貌观察");
    assert.equal(await phase.innerText(), after);
    assert.ok(delta(night, await frame()) < 0.55, id + " 切换后观察位置改变");
  }
  for (const id of ["orion", "crab", "blackhole"]) {
    await open(id);
    for (const name of [
      "全貌观察",
      "放大",
      "缩小",
      "重置视角",
      "切换观察视角",
      "重新聚焦",
    ])
      assert.equal(await button(name).count(), 0);
    const base = await frame();
    await drag();
    await page.mouse.wheel(0, 500);
    await page.mouse.dblclick(415, 395);
    for (const key of ["+", "ArrowRight", "ArrowDown", "r"])
      await page.keyboard.press(key);
    await page.waitForTimeout(200);
    assert.ok(delta(base, await frame()) < 0.1, id + " 镜头未锁定");
    await click("播放");
    await page.waitForTimeout(1500);
    await click("暂停");
    const moving = await frame();
    assert.ok(delta(base, moving) > 0.4, id + " 动态演示没有变化");
    assert.ok(delta(moving, await frame()) < 0.1, id + " 未定格");
  }
  assert.deepEqual(errors, []);
});
