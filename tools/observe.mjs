// Production observation, with separate runs for timing and recording.
import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import os from "node:os";
const [build = "dist", output = ".qa/observation", mode = "measure"] =
  process.argv.slice(2);
mkdirSync(output, { recursive: true });
const server = await preview({
  build: { outDir: build },
  preview: { host: "127.0.0.1", port: 4280 },
});
const url = server.resolvedUrls.local[0];
const br = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const mobile = mode === "mobile",
  viewport = mobile
    ? { width: 390, height: 844 }
    : mode === "closeup"
      ? { width: 1920, height: 1080 }
      : { width: 1120, height: 720 };
const page = await br.newPage({ viewport, hasTouch: mobile, isMobile: mobile });
const button = (name) =>
  page.getByRole("button", { name, exact: true }).first();
const click = (name) => button(name).click();
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name) =>
  page.screenshot({ path: output + "/" + name + ".jpg", quality: 95 });
const cdp = await page.context().newCDPSession(page);
const select = async (name) => {
  await click("搜索天体");
  await page.getByRole("textbox").fill(name);
  await page.getByRole("textbox").press("Enter");
  await page.getByRole("heading", { name, exact: true }).first().waitFor();
};
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("response", (r) => {
  if (r.status() >= 400) errors.push([r.status(), r.url()]);
});
const report = {
  viewport,
  version: br.version(),
  platform: os.platform() + " " + os.release(),
  cpu: os.cpus()[0].model,
  errors,
};
const save = () =>
  writeFileSync(output + "/" + mode + ".json", JSON.stringify(report, null, 2));
async function sample(action) {
  await page.evaluate(() => {
    const times = (window.times = []);
    function tick(t) {
      if (window.times !== times) return;
      times.push(t);
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
  await action();
  return page.evaluate(() => {
    const times = window.times;
    window.times = null;
    const a = times
      .slice(1)
      .map((t, i) => t - times[i])
      .sort((x, y) => x - y);
    return {
      frames: a.length,
      ms: times.at(-1) - times[0],
      p50: a[Math.floor(a.length * 0.5)],
      p95: a[Math.floor(a.length * 0.95)],
      max: a.at(-1),
    };
  });
}
async function record(name, action) {
  const frames = [];
  const receive = ({ data, metadata, sessionId }) => {
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    if (!frames.length || metadata.timestamp - frames.at(-1).time >= 1 / 30)
      frames.push({ data, time: metadata.timestamp });
  };
  cdp.on("Page.screencastFrame", receive);
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 85 });
  await action();
  await cdp.send("Page.stopScreencast");
  cdp.off("Page.screencastFrame", receive);
  const ff =
    "tools/audio-originals/encoder/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe";
  const encoder = process.env.FFMPEG_PATH || (existsSync(ff) ? ff : "ffmpeg");
  const chunks = [];
  for (let i = 0, t = frames[0].time; t <= frames.at(-1).time; t += 1 / 15) {
    while (frames[i + 1]?.time <= t) i++;
    chunks.push(Buffer.from(frames[i].data, "base64"));
  }
  execFileSync(
    encoder,
    [
      "-loglevel",
      "error",
      "-y",
      "-f",
      "image2pipe",
      "-framerate",
      "15",
      "-vcodec",
      "mjpeg",
      "-i",
      "pipe:0",
      "-vf",
      "pad=ceil(iw/2)*2:ceil(ih/2)*2",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-pix_fmt",
      "yuv420p",
      output + "/" + name + ".mp4",
    ],
    { input: Buffer.concat(chunks) },
  );
  report[name] = { frames: frames.length, seconds: chunks.length / 15 };
  save();
}
try {
  if (mode === "cold") {
    report.cold = [];
    for (let i = 0; i < 3; i++) {
      const trial = await br.newPage({ viewport });
      const session = await trial.context().newCDPSession(trial);
      await session.send("Network.enable");
      await session.send("Network.setCacheDisabled", { cacheDisabled: true });
      await session.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 80,
        downloadThroughput: 2500000,
        uploadThroughput: 2500000,
      });
      let bytes = 0;
      session.on(
        "Network.responseReceived",
        ({ response }) => (bytes += response.encodedDataLength),
      );
      session.on("Network.dataReceived", (e) => (bytes += e.encodedDataLength));
      await trial.goto(url, { waitUntil: "commit" });
      await trial
        .getByRole("button", { name: "跳过开场" })
        .click({ trial: true });
      report.cold.push({
        ms: await trial.evaluate(() => performance.now()),
        bytes,
      });
      await trial.close();
    }
  } else if (mode === "intro") {
    await record("opening", async () => {
      await page.goto(url);
      await button("宇宙之旅").waitFor({ timeout: 90000 });
      await wait(1000);
    });
  } else {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(url);
    await button("宇宙之旅").waitFor({ timeout: 60000 });
    report.ready = await page.evaluate(() => {
      const gl = document.querySelector("canvas").getContext("webgl2");
      return {
        ms: performance.now(),
        bytes: [
          ...performance.getEntriesByType("navigation"),
          ...performance.getEntriesByType("resource"),
        ].reduce((n, e) => n + e.transferSize, 0),
        gpu: gl.getParameter(
          gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
        ),
        dpr: devicePixelRatio,
      };
    });
    await click("探索设置");
    report.quality = await page
      .getByText(/当前为/)
      .first()
      .innerText();
    await click("关闭");
    await wait(800);
    if (mode === "measure" || mode === "closeup") {
      await shot("galaxy");
      for (const name of mode === "closeup"
        ? ["木星"]
        : ["太阳", "地球", "土星", "猎户座星云", "黑洞", "木星"]) {
        report[name] = await sample(async () => {
          await select(name);
          await wait(2800);
        });
        await shot(name);
        save();
        console.log(name, report[name]);
      }
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await click("播放");
      if (mode === "closeup") {
        await click("观察大红斑");
        await click("相邻喷流");
        await click("显示风向");
      }
      await wait(1500);
      report.idle = await sample(() => wait(15000));
      report.drag = await sample(async () => {
        await page.mouse.move(210, 335);
        await page.mouse.down();
        const start = Date.now();
        while (Date.now() - start < 15000) {
          await page.mouse.move(
            320 + 110 * Math.sin((Date.now() - start) / 1500),
            335,
          );
          await wait(25);
        }
        await page.mouse.up();
      });
      if (mode === "closeup") {
        await click("返回木星");
        await wait(1000);
      }
      await click("返回太阳系");
      await wait(2200);
      await shot("return");
    } else if (mode === "matched") {
      await select("木星");
      await button("定位大红斑").waitFor();
      await click("缩小");
      await page.mouse.move(320, 290);
      await page.mouse.wheel(0, 120);
      await wait(600);
      await shot("matched");
    } else if (mode === "jupiter") {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await click("播放");
      await record("storm", async () => {
        await select("木星");
        await wait(2400);
        await click("观察大红斑");
        await wait(2100);
        await click("相邻喷流");
        await wait(2000);
        await click("暂停");
        await wait(500);
        await shot("paused");
        await click("显示风向");
        await wait(1600);
        await shot("wind");
        await page.mouse.move(340, 260);
        await page.mouse.down();
        await page.mouse.move(580, 310, { steps: 16 });
        await page.mouse.up();
        await wait(950);
        await click("重新聚焦");
        await wait(1400);
        await click("播放");
        await wait(1600);
        await click("返回木星");
        await wait(1600);
        await click("返回太阳系");
        await wait(2100);
      });
    } else if (mode === "mobile") {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await record("phone", async () => {
        await select("木星");
        await wait(3700);
        await shot("phone");
        await click("返回太阳系");
        await wait(2600);
      });
    } else if (mode === "tour") {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await record("takeover", async () => {
        await click("宇宙之旅");
        await wait(1900);
        await page.mouse.move(340, 260);
        await page.mouse.down();
        await page.mouse.move(520, 310, { steps: 6 });
        await page.mouse.up();
        await wait(1100);
        await button("继续导览").last().click();
        await wait(2300);
        await click("结束导览");
        await wait(1100);
      });
    }
  }
} finally {
  save();
  console.log(report);
  await br.close();
  await server.close();
}
