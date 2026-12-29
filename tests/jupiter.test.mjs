import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { createServer, preview } from "vite";
import sharp from "sharp";
import { mkdirSync } from "node:fs";
let browser, server;
before(async () => {
  server = process.env.PRODUCTION
    ? await preview({ preview: { host: "127.0.0.1", port: 4295 } })
    : await createServer({ server: { host: "127.0.0.1", port: 5295 } });
  if (server.listen) await server.listen();
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
});
after(async () => {
  await browser?.close();
  await server?.close();
});
const button = (page, name) =>
  page.getByRole("button", { name, exact: true }).first();
async function openJupiter(t, width = 1120, height = 720) {
  const page = await browser.newPage({
    viewport: { width, height },
    reducedMotion: "reduce",
  });
  t.after(() => page.close());
  page.setDefaultTimeout(8000);
  page.on("pageerror", (err) => assert.fail(err.message));
  await page.goto(server.resolvedUrls.local[0], { timeout: 60000 });
  await button(page, "搜索天体").click();
  const search = page.getByRole("textbox");
  await search.fill("木星");
  await search.press("Enter");
  await page.getByRole("heading", { name: "木星", exact: true }).waitFor();
  await button(page, "定位大红斑").waitFor();
  return page;
}
async function settledView(page) {
  const clip = { x: 218, y: 240, width: 238, height: 240 };
  let previous;
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    const image = await page.screenshot({ clip });
    if (previous?.equals(image)) return;
    previous = image;
  }
  assert.fail("木星没有在暂停的机位停稳");
}
async function shot(page, name) {
  mkdirSync(".qa/jupiter", { recursive: true });
  return page.screenshot({ path: ".qa/jupiter/" + name + ".png" });
}
test("首次打开木星就能在受光面上辨认砖红色风暴", async (t) => {
  const page = await openJupiter(t);
  const pixels = await sharp(await shot(page, "globe"))
    .extract({ left: 120, top: 170, width: 480, height: 385 })
    .removeAlpha()
    .raw()
    .toBuffer();
  let warm = 0;
  for (let i = 0; i < pixels.length; i += 3) {
    const [r, g, b] = pixels.subarray(i, i + 3);
    if (r > 145 && r - g > 70 && g - b > 10) warm++;
  }
  assert.ok(warm > 280, "亮侧应有肉眼可辨的暖红区域，实际像素数 " + warm);
});

test("风暴两侧的云丝向相反方向移动，暂停可定格", async (t) => {
  const page = await openJupiter(t);
  const frame = async (name) =>
    sharp(await shot(page, name))
      .greyscale()
      .raw()
      .toBuffer();
  const a = await frame("before");
  await button(page, "播放").click();
  await page.waitForTimeout(1500);
  await button(page, "暂停").click();
  const b = await frame("after");
  // Find the closest matching cloud pattern on each side in the two screenshots.
  const north = drift(a, b, 318, 381, 1120, 12).dx,
    south = drift(a, b, 275, 492, 1120, 12).dx;
  assert.ok(north < -2 && south > 2, "两条云带的水平位移 " + [north, south]);
  await page.waitForTimeout(350);
  const c = await frame("paused");
  assert.deepEqual(
    c.subarray(381 * 1120 + 300, 381 * 1120 + 340),
    b.subarray(381 * 1120 + 300, 381 * 1120 + 340),
  );
});

test("热点和面板都能聚焦红斑，退回木星后保留图鉴检索", async (t) => {
  const page = await openJupiter(t);
  const hot = button(page, "定位大红斑");
  await hot.click();
  await button(page, "返回木星").waitFor();
  await settledView(page);
  const zoom = await shot(page, "storm");
  await page.keyboard.press("Escape");
  await button(page, "观察大红斑").click();
  await button(page, "返回木星").waitFor();
  await settledView(page);
  const same = await shot(page, "storm-panel");
  const patch = async (img) =>
    sharp(img)
      .extract({ left: 300, top: 312, width: 80, height: 80 })
      .removeAlpha()
      .raw()
      .toBuffer();
  const center = await patch(zoom);
  assert.ok((await patch(same)).equals(center));
  assert.ok(center[0] - center[1] > 65, "近景中心应是大红斑");
  await button(page, "返回木星").click();
  await button(page, "返回太阳系").click();
  await button(page, "天体图鉴").click();
  assert.equal(await page.getByRole("textbox").inputValue(), "木星");
});

test("相邻喷流可在同一机位叠加风向，阅读解释后关闭", async (t) => {
  const page = await openJupiter(t);
  await button(page, "观察大红斑").click();
  await button(page, "相邻喷流").click();
  const winds = button(page, "显示风向");
  const clouds = () =>
    page.screenshot({ clip: { x: 140, y: 150, width: 420, height: 420 } });
  const clear = await clouds();
  await winds.click();
  await page.getByRole("img", { name: /北侧向西/ }).waitFor();
  assert.equal(await winds.getAttribute("aria-pressed"), "true");
  assert.ok(!(await clouds()).equals(clear), "画面应出现箭头");
  await page.getByText("为什么", { exact: true }).click();
  await page.getByRole("link", { name: /NASA/ }).first().waitFor();
  await shot(page, "wind");
  await winds.click();
  assert.equal(await page.getByRole("img", { name: /北侧向西/ }).count(), 0);
  assert.ok((await clouds()).equals(clear), "关闭风向后云带原位不动");
});

test("手机减少动态模式下可在原机位分步观察并横屏阅读", async (t) => {
  const page = await openJupiter(t, 390, 844);
  await button(page, "观察大红斑").press("Enter");
  await button(page, "后一时刻").waitFor();
  const before = await sharp(await shot(page, "phone"))
    .greyscale()
    .raw()
    .toBuffer();
  const next = button(page, "后一时刻");
  await next.waitFor();
  const rect = await next.boundingBox();
  assert.ok(rect.height >= 44 && rect.y + rect.height < 844);
  await next.press("Enter");
  await page.getByText("时刻二", { exact: true }).waitFor();
  const after = await sharp(await shot(page, "phone-next"))
    .greyscale()
    .raw()
    .toBuffer();
  const north = drift(before, after, 149, 173, 390, 34);
  const south = drift(before, after, 196, 340, 390, 34);
  assert.ok(
    north.dx < -5 && south.dx > 5,
    "静态比较中红斑上下的参考云丝应分别向左和向右移动 " +
      JSON.stringify([north, south]),
  );
  await page.setViewportSize({ width: 844, height: 390 });
  await page.getByText("时刻二", { exact: true }).waitFor();
  await button(page, "前一时刻").press("Enter");
  await page.getByText("时刻一", { exact: true }).waitFor();
  await shot(page, "phone-wide");
  await page.keyboard.press("Escape");
  await button(page, "观察大红斑").waitFor();
});

test("暂停转到背面后能找回风暴，第二次返回恢复刚才的取景", async (t) => {
  const page = await openJupiter(t);
  const pin = button(page, "定位大红斑");
  await pin.waitFor();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const visit = async () => {
    await button(page, "观察大红斑").click();
    await settledView(page);
    const center = await sharp(await page.screenshot())
      .extract({ left: 340, top: 360, width: 1, height: 1 })
      .raw()
      .toBuffer();
    assert.ok(center[0] - center[1] > 65, "重新聚焦后中心应为红斑");
    await button(page, "返回木星").click();
    await settledView(page);
  };
  await visit();
  await pin.waitFor();
  await page.mouse.move(120, 350);
  await page.mouse.down();
  await page.mouse.move(670, 350, { steps: 15 });
  await page.mouse.up();
  await pin.waitFor({ state: "hidden" });
  await settledView(page);
  await visit();
  assert.ok(await pin.isHidden(), "应该回到刚才看不到大红斑的背面");
});

test("性能档可仅用键盘从搜索进入比较、获取风向状态并返回", async (t) => {
  const page = await browser.newPage({
    viewport: { width: 1120, height: 720 },
    reducedMotion: "reduce",
  });
  t.after(() => page.close());
  page.setDefaultTimeout(4000);
  await page.goto(server.resolvedUrls.local[0], { timeout: 60000 });
  await button(page, "探索设置").click();
  await button(page, "性能").click();
  const press = (key) => page.keyboard.press(key);
  await press("Escape");
  await press("/");
  await page.getByRole("textbox").waitFor();
  await page.keyboard.type("Jupiter");
  await press("Enter");
  await button(page, "定位大红斑").waitFor();
  await shot(page, "low");
  async function activate(name) {
    const target = button(page, name);
    await target.waitFor();
    for (let i = 0; i < 10; i++) {
      if (await target.evaluate((el) => el === document.activeElement))
        return press("Enter");
      await press("Tab");
    }
    assert.fail("未能用 Tab 键到达 " + name);
  }
  await activate("观察大红斑");
  await activate("相邻喷流");
  await activate("后一时刻");
  await page.getByText("时刻二", { exact: true }).waitFor();
  await activate("显示风向");
  await page.getByRole("status").filter({ hasText: "北侧向西" }).waitFor();
  await shot(page, "low-winds");
  await press("Escape");
  await button(page, "返回太阳系").waitFor();
  await press("Escape");
  await button(page, "宇宙之旅").waitFor();
});

test("手机文字放大两倍后仍能查看对照并返回", async (t) => {
  const page = await openJupiter(t, 390, 844);
  await button(page, "观察大红斑").click();
  // Emulate a user text-size override without scaling the WebGL viewport.
  await page.getByRole("complementary").evaluate((panel) => {
    const sizes = Array.from(panel.querySelectorAll("*"), (el) => [
      el,
      parseFloat(getComputedStyle(el).fontSize),
    ]);
    for (const [el, size] of sizes) el.style.fontSize = size * 2 + "px";
  });
  await shot(page, "large");
  const title = await page
    .getByRole("heading", { name: "木星", exact: true })
    .boundingBox();
  assert.ok(
    title.y + title.height <= (await button(page, "大红斑").boundingBox()).y,
    "放大后的标题不能压住观察点",
  );
  for (const name of ["后一时刻", "显示风向", "返回木星", "重新聚焦"]) {
    const target = button(page, name);
    await target.scrollIntoViewIfNeeded();
    const rect = await target.boundingBox();
    assert.ok(
      rect.x >= 0 &&
        rect.x + rect.width <= 390 &&
        rect.y + rect.height <= 844 &&
        rect.width >= 44 &&
        rect.height >= 44,
      name + " " + JSON.stringify(rect),
    );
    await target.click({ trial: true });
  }
  await button(page, "返回木星").click();
  await button(page, "返回太阳系").waitFor();
});
function drift(a, b, x, y, width, range) {
  let best = Infinity,
    dx = 0,
    dy = 0;
  for (let j = -14; j <= 14; j++)
    for (let i = -range; i <= range; i++) {
      let error = 0;
      for (let py = y - 10; py < y + 10; py++)
        for (let px = x - 18; px < x + 18; px++) {
          const p = py * width + px;
          error += Math.abs(a[p] - b[p + j * width + i]);
        }
      if (error < best) {
        best = error;
        dx = i;
        dy = j;
      }
    }
  return { dx, dy, err: Math.round((best / 720) * 10) / 10 };
}

test("从滚动后的图鉴进入木星，返回仍能在相同位置继续浏览", async (t) => {
  const page = await openJupiter(t);
  await button(page, "返回太阳系").click();
  await button(page, "天体图鉴").click();
  await button(page, "清空搜索").click();
  const item = page.getByRole("button", { name: /木星.*Jupiter/i }).first();
  await item.scrollIntoViewIfNeeded();
  await item.click({ trial: true });
  const old = await item.boundingBox();
  await item.click();
  await button(page, "观察大红斑").click();
  await button(page, "返回木星").click();
  await button(page, "返回太阳系").click();
  await button(page, "天体图鉴").click();
  await item.waitFor();
  const restored = await item.boundingBox();
  assert.ok(
    Math.abs(old.y - restored.y) < 2,
    "图鉴条目的纵坐标 " + [old.y, restored.y],
  );
});

test("连续比较下一时刻，红斑两侧的云纹仍顺着各自的风向移动", async (t) => {
  const page = await openJupiter(t, 390, 844);
  await button(page, "观察大红斑").click();
  await button(page, "相邻喷流").click();
  const frame = async (name) =>
    sharp(await shot(page, name))
      .greyscale()
      .raw()
      .toBuffer();
  const shifts = [];
  for (let i = 0; i < 4; i++) {
    if (i) {
      await page
        .getByRole("button", { name: /^播放(演示)?$/ })
        .first()
        .click();
      await page
        .getByRole("button", { name: /^暂停(演示)?$/ })
        .first()
        .click();
    }
    const a = await frame("flow-" + i);
    await button(page, "后一时刻").click();
    const b = await frame("flow-" + i + "-next");
    shifts.push([
      drift(a, b, 149, 173, 390, 34).dx,
      drift(a, b, 196, 340, 390, 34).dx,
    ]);
  }
  assert.ok(
    shifts.every(([north, south]) => north < -5 && south > 5),
    "逐次比较的水平位移 " + JSON.stringify(shifts),
  );
});

test("大红斑近景保留砖红色和旋涡内部的明暗纹理", async (t) => {
  const page = await openJupiter(t);
  await button(page, "观察大红斑").click();
  await settledView(page);
  const storm = sharp(await shot(page, "detail")).extract({
    left: 283,
    top: 322,
    width: 108,
    height: 76,
  });
  const {
    channels: [r, g, b],
  } = await sharp(await storm.png().toBuffer()).stats();
  const levels = (await storm.greyscale().raw().toBuffer()).sort();
  const contrast =
    levels[Math.floor(levels.length * 0.95)] -
    levels[Math.floor(levels.length * 0.05)];
  assert.ok(
    r.mean > 150 && r.mean - g.mean > 70 && g.mean - b.mean < 50,
    "中心应呈砖红色 " + [r.mean, g.mean, b.mean].map(Math.round),
  );
  // The unenhanced image spans 40 levels. Allow small changes in framing.
  assert.ok(contrast >= 45, "旋涡中央明暗跨度不足 " + contrast);
});
