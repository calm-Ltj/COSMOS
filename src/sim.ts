import * as T from "three";
import { byId } from "./catalog";
export type Quality = 0 | 1 | 2 | 3;
export const qualityNames = ["性能", "均衡", "高画质", "电影级"];
export const reduced = matchMedia("(prefers-reduced-motion: reduce)");
export const cloudStep = 1.5;
export const isPhone = () => innerWidth <= 720;
function defaultQuality(): Quality {
  const cores = navigator.hardwareConcurrency || 6;
  return cores <= 4 ? 0 : isPhone() || cores <= 6 ? 1 : 2;
}
export function preference(name: string) {
  try {
    return localStorage.getItem("cosmos.v3." + name);
  } catch {
    return null;
  }
}
export function save(name: string, value: string) {
  try {
    localStorage.setItem("cosmos.v3." + name, value);
  } catch {
    /* private browsing */
  }
}
export const chapters = [
  ["earth", "日出时分", "晨光照亮大气边缘，地表的灯火渐渐隐去。"],
  ["moon", "地月之间", "太阳光从侧面照过，撞击坑的边缘投下长长的影子。"],
  ["sun", "恒星之火", "穿过日冕，观察光球表面起伏的等离子体。"],
  ["belt", "岩石群岛", "在火星与木星之间，岩石各自沿轨道绕日飞行。"],
  ["jupiter", "风暴之眼", "交替吹向东西的急流，织出明暗相间的云带。"],
  ["saturn", "冰环之舞", "无数碎冰绕行土星，远看连成一层薄薄的光环。"],
  ["mw", "回望银河", "从太阳系退向深空，群星汇入银河的旋臂。"],
  ["orion", "恒星的摇篮", "炽热的年轻恒星，照亮了诞生它们的气体与尘埃。"],
  ["blackhole", "光的边界", "光路在强引力下弯曲，吸积盘的背面浮现在暗影上方。"],
  ["mw", "归于星海", "银河的一条小旋臂里，太阳带着地球继续前行。"],
] as const;
export const chapterSeconds = 7.6;
export const tourLength = chapters.length * chapterSeconds;
export function fixedView(id: string) {
  return id === "orion" || id === "crab" || id === "blackhole";
}
export function special(id: string) {
  return byId[id]?.kind === "深空" || id === "belt" || id === "comet";
}
export function initSim() {
  const setting = preference("quality");
  const auto = setting === null || !["0", "1", "2", "3"].includes(setting);
  const quality: Quality = auto
    ? defaultQuality()
    : (Number(setting) as Quality);
  const target = new URLSearchParams(window.location.search).get("body") ?? "";
  const body = Object.hasOwn(byId, target) ? byId[target] : undefined;

  const sim = {
    quality,
    auto,
    low: quality < 2,
    clean: false,
    preset: 0,
    t: 0,
    focusStart: 0,
    study: false,
    manualSpin: 0,
    fullLight: false,
    sunAngle: 0 as number | null, // null follows the Sun in the orbit model
    storm: false,
    jets: false,
    winds: false,
    later: false,
    cloudOffset: 0,
    restoreGlobe: false,
    speed: 1,
    playing: !reduced.matches,
    labels: true,
    orbits: false,
    solarOrbits: true,
    nebula: true,
    bloom: true,
    fade: 1,
    flight: 0,
    variant: target === "m31" ? 1 : target === "m33" ? 2 : 0,
    selected: body?.id ?? "",
    solar: body?.kind === "太阳系" || target === "sun",
    action: 0,
    quick: false,
    zoom: 1,
    pitch: 0,
    yaw: 0,
    hover: "",
    intro: false,
    introTime: 0,
    tour: false,
    chapter: 0,
    tourTime: 0,
    ready: false,
    holdCamera: false,
  };
  function fallback(event: Event) {
    if (event.target instanceof HTMLCanvasElement && event.target.isConnected)
      window.location.replace("/atlas.html#" + (sim.selected || "earth"));
  }
  for (const event of ["webglcontextcreationerror", "webglcontextlost"]) {
    window.addEventListener(event, fallback, true);
    if (import.meta.hot)
      import.meta.hot.dispose(() =>
        window.removeEventListener(event, fallback, true),
      );
  }
  return sim;
}
export type Sim = ReturnType<typeof initSim>;
export function setQuality(s: Sim, q: number) {
  s.auto = q < 0;
  s.quality = s.auto ? defaultQuality() : (q as Quality);
  s.low = s.quality < 2;
  save("quality", s.auto ? "auto" : String(q));
}
export const places: Record<string, [number, number, number]> = {
  sun: [1.67, -4.21, 0.27],
  vega: [-3.94, 3.95, 0.4],
  sirius: [4.68, 1.51, 0.27],
  polaris: [1.59, 6.44, 0.31],
  betel: [-3.15, -2.48, 0.26],
  proxima: [-6.54, 0.82, 0.25],
};
function orbit(radius: number, azimuth: number): [number, number, number] {
  return [radius * Math.cos(azimuth), radius * Math.sin(azimuth), 0];
}
export const solarPlaces: typeof places = {
  sun: [0, 0, 0],
  mercury: orbit(1.36, 0.6),
  venus: orbit(2.17, -1.23),
  earth: orbit(3.15, 2.92),
  moon: [0, 0, 0],
  mars: orbit(4.22, 1.56),
  jupiter: orbit(5.94, -0.46),
  saturn: orbit(7.54, 2.37),
  uranus: orbit(8.83, 0.99),
  neptune: orbit(10.22, 3.68),
};
export const moonOrbit = 0.59;
export function location(id: string, sim: Sim, out: T.Vector3) {
  if (id === "moon") {
    location("earth", sim, out);
    out.x -= moonOrbit * Math.cos(sim.t * 0.32);
    out.y -= moonOrbit * Math.sin(sim.t * 0.32);
    return out;
  }
  const [x, y, z] = (sim.solar ? solarPlaces : places)[id] ?? [0, 0, 0],
    r = Math.hypot(x, y);
  const a =
    Math.atan2(y, x) +
    sim.t *
      (sim.solar
        ? 0.36 / Math.pow(Math.max(r, 1), 1.42)
        : 0.006 + 0.004 / (0.35 + r * 0.2));
  return out.set(r * Math.cos(a), r * Math.sin(a), z);
}
const radii: Record<string, number> = {
  sun: 0.69,
  mercury: 0.095,
  venus: 0.163,
  earth: 0.197,
  moon: 0.072,
  mars: 0.128,
  jupiter: 0.455,
  saturn: 0.327,
  uranus: 0.238,
  neptune: 0.225,
};
export const bodySize = (id: string, solar: boolean) =>
  solar ? (radii[id] ?? 0.1) : 0.053;
export const home = (w: number, h: number) =>
  Math.max(26.5, (h / w) * (w <= 720 ? 32 : 38));
