// Run against the production bundle after npm run build.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";

test("图鉴筛选、键盘搜索、天体档案和手机抽屉", async (t) => {
  const server = await preview({ preview: { host: "127.0.0.1", port: 4318 } });
  t.after(() => server.httpServer.close());
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 1120, height: 720 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).first();
  const click = (name) => button(name).click();
  const search = page.getByRole("textbox");
  page.setDefaultTimeout(12000);
  await page.goto(server.resolvedUrls.local[0]);
  await click("3D 星图");
  await click("下一组天体");
  await click("上一组天体");
  await click("探索地球");
  await click("返回太阳系");
  await click("返回首页");
  await click("3D 星图");
  await page.locator(".intro").waitFor();
  assert.equal(await page.locator(".intro").count(), 1);
  assert.equal(await page.locator(".intro h1").innerText(), "银河系");
  await click("图层");
  await click("星云");
  assert.equal(await page.locator(".starlight").count(), 0);
  await click("星云");
  await page.keyboard.press("Escape");
  await click("天体图鉴");
  const entries = page.locator(".entry");
  const names = await entries
    .locator("span")
    .evaluateAll((nodes) => nodes.map((node) => node.firstChild.textContent));
  assert.equal(new Set(names).size, 25);
  const dialog = page.getByRole("dialog");
  for (const [kind, count] of [
    ["太阳系", 12],
    ["恒星", 6],
    ["全部", 25],
  ]) {
    await dialog.getByRole("button", { name: kind, exact: true }).click();
    assert.equal(await entries.count(), count);
  }
  await search.fill("无此编号");
  await click("查看全部");
  await page.keyboard.press("Escape");
  assert.ok(
    await button("天体图鉴").evaluate((el) => el === document.activeElement),
  );
  for (const name of names) {
    await page.keyboard.press("/");
    await search.fill(name);
    await search.press("Enter");
    await page.getByRole("heading", { name, exact: true }).waitFor();
    if (name !== "木星") {
      const summary = page.locator(".question summary");
      assert.ok((await summary.innerText()).endsWith("？"), name);
      await summary.click();
      await page.locator(".question p").waitFor();
    }
    assert.ok(
      await page
        .locator("aside")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
      name,
    );
    await page.keyboard.press("Escape");
  }
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.locator(".exhibit:visible").count(), 2);
  await click("搜索天体");
  await search.fill("M31");
  await search.press("Enter");
  await page
    .getByRole("heading", { name: "仙女座星系", exact: true })
    .waitFor();
  await click("收起资料");
  assert.ok(await button("俯瞰星盘").isHidden());
  await click("显示资料");
  await click("俯瞰星盘");
  await click("侧看星盘");
  await click("展开资料");
  await click("恢复半屏");
  await click("返回星系");
  await click("纯净视图");
  await click("显示界面");
  await button("宇宙之旅").waitFor();
  assert.deepEqual(errors, []);
});
