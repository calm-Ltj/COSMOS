import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";
import sharp from "sharp";
test("关闭 WebGL 后可检索 25 个天体并逐项切换图解", async (t) => {
  const server = await preview({ preview: { host: "127.0.0.1", port: 46118 } });
  t.after(() => server.close());
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--disable-webgl"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(3500);
  await page.goto(server.resolvedUrls.local[0] + "?body=mars");
  await page.getByRole("heading", { name: /火星/ }).waitFor();
  await page.getByRole("link", { name: /三维探索/ }).click();
  await page.waitForURL("**/atlas.html#mars");
  await page.getByRole("heading", { name: /火星/ }).waitFor();
  const search = page.getByRole("searchbox");
  await search.fill("M42");
  await page.getByRole("button", { name: /猎户座星云/ }).click();
  await search.fill("");
  const items = page.getByRole("navigation").getByRole("button");
  assert.equal(await items.count(), 25);
  for (const item of await items.all()) {
    await item.click();
    const diagram = page.getByRole("img");
    await diagram.waitFor();
    await diagram.evaluate((el) =>
      Promise.all(
        [...el.querySelectorAll("image")].map((image) => image.decode()),
      ),
    );
    const capture = async () =>
      sharp(await diagram.screenshot())
        .resize(140, 88)
        .removeAlpha()
        .raw()
        .toBuffer();
    const a = await capture();
    const change = async () => {
      const b = await capture();
      return a.reduce((sum, x, i) => sum + Math.abs(x - b[i]), 0) / a.length;
    };
    const toggle = page.getByRole("button", { pressed: false }).last();
    await toggle.click();
    assert.ok((await change()) > 0.1, await item.innerText());
    await page.getByRole("button", { pressed: true }).click();
    assert.ok((await change()) < 0.1, await item.innerText());
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
});
