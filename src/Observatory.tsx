import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ArrowUpRight } from "lucide-react";
import { byId } from "./catalog";
import { reduced, type Sim } from "./sim";

// Decorative, screen-space dust, separate from the simulation and its pick targets.
export function Starlight({ sim, active }: { sim: Sim; active: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d")!;
    if (!ctx) return;
    let w = 0,
      h = 0,
      frame = 0,
      last = 0,
      mx = 0,
      my = 0,
      x = 0,
      y = 0;
    let seed = 318;
    const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    const stars = Array.from({ length: 1750 }, () => ({
      u: random(),
      v: random(),
      z: random(),
      phase: random() * 6.28,
      color:
        random() < 0.32 ? "#ffda9e" : random() < 0.52 ? "#a5ceff" : "#fff7e7",
    }));
    function paint(now: number) {
      if (active && !reduced.matches && !document.hidden)
        frame = requestAnimationFrame(paint);
      if (now && now - last < 40) return;
      last = now;
      const t = reduced.matches ? 0 : sim.t;
      x += (mx - x) * 0.065;
      y += (my - y) * 0.065;
      ctx.clearRect(0, 0, w, h);
      const amount = Math.min(
        stars.length,
        Math.ceil((w * h) / (sim.low ? 1150 : 700)),
      );
      for (let i = 0; i < amount; i++) {
        const s = stars[i],
          depth = s.z * s.z;
        const px =
          ((s.u * (w + 80) + t * (0.42 + depth * 1.7)) % (w + 80)) -
          40 +
          x * depth;
        const py = ((s.v * (h + 80) + t * 0.32) % (h + 80)) - 40 + y * depth;
        const a =
          (0.38 + 0.24 * Math.sin(t * (0.36 + s.z) + s.phase)) * (0.45 + depth);
        const r = 0.5 + depth * 1.36;
        ctx.fillStyle = s.color;
        ctx.globalAlpha = a;
        ctx.fillRect(px, py, r, r);
        if (i % 59 === 0 && py > h * 0.12) {
          const size = 10 + depth * 19;
          const g = ctx.createRadialGradient(px, py, 0, px, py, size);
          g.addColorStop(0, s.color);
          g.addColorStop(0.16, s.color + "55");
          g.addColorStop(1, s.color + "00");
          ctx.fillStyle = g;
          ctx.fillRect(px - size, py - size, 2 * size, 2 * size);
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.moveTo(px - size * 0.7, py);
          ctx.lineTo(px - 1, py - 1);
          ctx.lineTo(px, py - size);
          ctx.lineTo(px + 1, py - 1);
          ctx.lineTo(px + size * 0.7, py);
          ctx.lineTo(px + 1, py + 1);
          ctx.lineTo(px, py + size);
          ctx.lineTo(px - 1, py + 1);
          ctx.fill();
        }
      }
      // A brief streak across the unlabelled upper sky, on the simulation clock.
      const phase = (t % 16) / 1.8;
      if (phase < 1 && active && !reduced.matches) {
        const px = w * (0.56 - phase * 0.3),
          py = h * (0.08 + phase * 0.16);
        const tail = Math.min(140, w * 0.16);
        const trail = ctx.createLinearGradient(px, py, px + tail, py);
        trail.addColorStop(0, "#fff1d9");
        trail.addColorStop(1, "#a2caff00");
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.84;
        ctx.strokeStyle = trail;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + tail, py - (tail * 0.53 * h) / w);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    function resize() {
      cancelAnimationFrame(frame);
      w = el.clientWidth;
      h = el.clientHeight;
      const dpr = Math.min(devicePixelRatio, sim.low ? 1 : 1.5);
      el.width = w * dpr;
      el.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint(0);
    }
    function move(e: PointerEvent) {
      if (e.pointerType === "mouse" && !e.buttons) {
        mx = (e.clientX / w - 0.5) * 32;
        my = (e.clientY / h - 0.5) * 24;
      }
    }
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    window.addEventListener("pointermove", move);
    reduced.addEventListener("change", resize);
    document.addEventListener("visibilitychange", resize);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener("pointermove", move);
      reduced.removeEventListener("change", resize);
      document.removeEventListener("visibilitychange", resize);
    };
  }, [sim, sim.low, active]);
  return <canvas ref={canvas} aria-hidden="true" className="starlight" />;
}

const solarRoute = [
  "earth",
  "moon",
  "mars",
  "jupiter",
  "saturn",
  "uranus",
  "neptune",
  "sun",
  "mercury",
  "venus",
];
const route = [
  "earth",
  "saturn",
  "orion",
  "blackhole",
  "moon",
  "mars",
  "jupiter",
  "m31",
  "crab",
  "neptune",
  "sun",
];
export function Exhibits({
  solar,
  choose,
}: {
  solar: boolean;
  choose: (id: string) => void;
}) {
  const ids = solar ? solarRoute : route;
  const [index, turn] = useState(0);
  const start = useRef<number | null>(null);
  function step(n: number) {
    turn((i) => (i + n + ids.length) % ids.length);
  }
  return (
    <section className="exhibits" aria-label="精选天体">
      <button aria-label="上一组天体" onClick={() => step(-1)}>
        <ChevronLeft />
      </button>
      <div
        className="reel"
        onTouchStart={(e) => (start.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (start.current !== null) {
            const d = e.changedTouches[0].clientX - start.current;
            if (Math.abs(d) > 36) step(d < 0 ? 1 : -1);
          }
          start.current = null;
        }}
      >
        {Array.from({ length: 5 }, (_, i) => {
          const id = ids[(index + i) % ids.length],
            b = byId[id];
          return (
            <button
              key={id}
              className={"exhibit exhibit-" + id}
              onClick={() => choose(id)}
              aria-label={"探索" + b.name}
            >
              <img
                alt=""
                width="520"
                height="420"
                src={"/exhibits/" + id + ".jpg"}
              />
              <span>
                {b.name}
                <small>{b.en}</small>
              </span>
              <ArrowUpRight size={15} />
            </button>
          );
        })}
      </div>
      <button aria-label="下一组天体" onClick={() => step(1)}>
        <ChevronRight />
      </button>
    </section>
  );
}
