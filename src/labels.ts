import type { Sim } from "./sim";
import { byId } from "./catalog";

type Rect = { x: number; y: number; w: number; h: number };
function intersects(a: Rect, b: Rect) {
  return Math.abs(a.x - b.x) < a.w + b.w && Math.abs(a.y - b.y) < a.h + b.h;
}
const occupied: Rect[] = [];
// Coordinates are CSS pixels from the WebGL projection. Reserve the fixed
// controls and already placed names before choosing a leader direction.
export function startLabels(w: number, h: number, sim: Sim) {
  occupied.length = 0;
  if (sim.selected) return;
  const phone = w <= 720 && h >= w;
  const wide = w >= 960 && h > 540;
  occupied.push(
    wide
      ? {
          x: 0,
          y: h * 0.39,
          w: w * 0.06 + Math.min(387, w * 0.34),
          h: Math.min(235, h * 0.32),
        }
      : {
          x: 0,
          y: h,
          w: phone ? w : 305,
          h: phone ? Math.min(382, h * 0.45) : h < 541 ? 150 : 405,
        },
    {
      x: w / 2,
      y: h,
      w: w / 2,
      h: wide
        ? Math.max(195, Math.min(302, h * 0.285))
        : h < 541
          ? 58
          : h < 660
            ? 78
            : phone
              ? 156
              : Math.min(254, h * 0.245),
    },
    {
      x: w - w * 0.04 - 22,
      y: phone ? h * 0.76 : wide ? h * 0.39 : h / 2,
      w: 43,
      h: 104,
    },
  );
  if (!sim.solar)
    occupied.push({
      x: w * (wide ? 0.659 : phone ? 0.5 : 0.555),
      y: h * (wide ? 0.413 : phone ? 0.349 : 0.425),
      w: Math.min(95, w * 0.092),
      h: w < 720 ? 25 : 45,
    });
}
export function placeLabel(
  el: HTMLElement,
  id: string,
  x: number,
  y: number,
  radius: number,
  w: number,
  h: number,
  sim: Sim,
) {
  const compact = w <= 720;
  const length = compact ? 23 : sim.solar ? 34 : 50,
    rise = compact ? 23 : sim.solar ? 28 : 38;
  const pad = sim.solar
    ? Math.max(4, radius * (id === "saturn" ? 2 : 1) - 6)
    : 0;
  const half = Math.max(22, byId[id].name.length * (compact ? 6.7 : 7.6)) + 7;
  const left = (compact
    ? ["proxima", "vega", "moon", "sirius"]
    : ["proxima", "vega", "betel", "moon"]
  ).includes(id)
    ? -1
    : 1;
  const top = ["betel", "sun", "sirius", "earth", "proxima"].includes(id)
    ? 1
    : -1;
  const dx = length + pad + half + 3;
  let chosen = false;
  let infoX = 0;
  const obstructed = intersects(occupied[0], { x, y, w: 10, h: 10 });
  for (const [u, v] of [
    [left, top],
    [-left, top],
    [left, -top],
    [-left, -top],
  ]) {
    if (obstructed) break;
    const label = {
      x: x + u * dx,
      y: y + v * rise,
      w: half + 3,
      h: compact ? 13 : 21,
    };
    if (
      label.x < label.w + 5 ||
      label.x > w - label.w - 5 ||
      label.y < (compact || h < 541 ? 80 : 112) ||
      label.y > h - 52
    )
      continue;
    if (occupied.some((other) => intersects(other, label))) continue;
    occupied.push(label, { x, y, w: 9, h: 9 });
    infoX = u * dx;
    el.style.setProperty("--x", u * dx + "px");
    el.style.setProperty("--y", v * rise + "px");
    el.style.setProperty("--leader", "scale(" + u + "," + v + ")");
    chosen = true;
    break;
  }
  if (!chosen) {
    el.style.setProperty("--x", (x > w * 0.5 ? -dx : dx) + "px");
    el.style.setProperty("--y", y < h * 0.5 ? rise + "px" : -rise + "px");
  }
  el.style.setProperty("--length", length + pad + "px");
  const extent = Math.hypot(length + pad, rise);
  const clip = sim.solar
    ? Math.max(0, Math.min(0.85, (radius + 2) / extent))
    : 0;
  el.style.setProperty("--crop", clip * 100 + "%");
  el.style.setProperty("--rise", rise + "px");
  el.style.setProperty(
    "--info",
    Math.max(130 - x, Math.min(w - x - 130, infoX)) + "px",
  );
  el.classList.toggle("crowded", !chosen);
  el.classList.toggle("above", y > h * 0.6);
  el.style.transform =
    "translate3d(" + x.toFixed(2) + "px," + y.toFixed(2) + "px,0)";
}
