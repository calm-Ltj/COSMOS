import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";

test("桌面首屏、导览章节和互动图解往返", async (t) => {
  const server = await preview({ preview: { host: "127.0.0.1", port: 46130 } });
  t.after(() => server.close());
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  await page.goto(server.resolvedUrls.local[0]);
  await button("探索土星").waitFor();
  await page.keyboard.press("ArrowRight");
  await button("探索地球").waitFor();
  await click("3D 星图");
  await page.locator(".loading").waitFor({ state: "hidden" });
  await click("暂停");
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [
    [1120, 720],
    [1280, 650],
    [1366, 768],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    const rect = (selector) => page.locator(selector).boundingBox();
    const intro = await rect(".intro");
    const strip = await rect(".exhibits");
    const header = await rect("header");
    assert.ok(
      intro.y >= header.y + header.height && intro.y + intro.height <= strip.y,
      width + "px 首屏互相遮挡",
    );
    assert.equal(await button("天体图鉴").count(), 1);
    assert.equal(
      await page.locator(".exhibit:visible").count(),
      width > 1240 ? 5 : 4,
    );
  }
  await page.setViewportSize({ width: 1366, height: 768 });
  await click("宇宙之旅");
  await page.locator(".chapterLinks button").nth(5).click();
  await click("暂停导览");
  await page.getByRole("heading", { name: "冰环之舞" }).waitFor();
  await page.waitForFunction(
    () => document.querySelector("#veil").style.opacity === "0",
  );
  await page.keyboard.press("ArrowRight");
  await page.getByRole("heading", { name: "回望银河" }).waitFor();
  await click("结束导览");
  await click("探索火星");
  await page.getByRole("link", { name: /火星互动图解/ }).click();
  await page.waitForURL("**/atlas.html#mars");
  await click("扬起尘霾");
  await click("恢复原图");
  await page.getByRole("link", { name: /进入三维探索/ }).click();
  await page.getByRole("heading", { name: "火星", exact: true }).waitFor();
  await click("探索设置");
  await click("播放开场");
  await click("跳过开场");
  await button("宇宙之旅").waitFor();
  assert.deepEqual(errors, []);
});
