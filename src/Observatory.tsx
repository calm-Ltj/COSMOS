import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ArrowUpRight } from "lucide-react";
import { byId } from "./catalog";
import { reduced, type Sim } from "./sim";
import { sequence } from "./SkyDust";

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
    const random = sequence(318);
    const stars = Array.from({ length: 800 }, () => ({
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
      if (now && now - last < (sim.low ? 40 : 30)) return;
      last = now;
      const t = reduced.matches ? 0 : sim.t;
      x += (mx - x) * 0.065;
      y += (my - y) * 0.065;
      ctx.clearRect(0, 0, w, h);
      const amount = Math.min(
        stars.length,
        Math.ceil((w * h) / (sim.low ? 2050 : 1250)),
      );
      for (let i = 0; i < amount; i++) {
        const s = stars[i],
          depth = s.z * s.z;
        const px =
          ((s.u * (w + 80) + t * (0.62 + depth * 4.7)) % (w + 80)) -
          40 +
          (x + 7 * Math.sin(s.phase + t * 0.16)) * depth;
        const py =
          ((s.v * (h + 80) + t * 0.62) % (h + 80)) -
          40 +
          (y + 9 * Math.cos(s.phase + t * 0.28)) * depth;
        const a =
          (0.38 + 0.24 * Math.sin(t * (0.36 + s.z) + s.phase)) * (0.45 + depth);
        const r = 0.6 + depth * 1.5;
        ctx.fillStyle = s.color;
        ctx.globalAlpha = a;
        ctx.fillRect(px, py, r, r);
        if (i % 59 === 0 && py > h * 0.12) {
          const size = 8 + depth * 16;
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
      // Vary the path each pass, keeping every spark on the simulation clock.
      const pass = Math.floor(t / 11);
      const phase = (t % 11) / 1.55;
      if (phase < 1 && !reduced.matches) {
        const px = w * (0.67 + 0.22 * Math.sin(pass * 7.3) - phase * 0.39);
        const py = h * (0.08 + 0.1 * Math.sin(pass * 3.4) + phase * 0.22);
        const tail = Math.min(176, w * 0.19) * Math.sin(phase * Math.PI);
        const rise = (tail * 0.56 * h) / w;
        const trail = ctx.createLinearGradient(px, py, px + tail, py - rise);
        trail.addColorStop(0, "#fff1d9");
        trail.addColorStop(0.28, "#bddcffb0");
        trail.addColorStop(1, "#a2caff00");
        ctx.globalAlpha = Math.sin(phase * Math.PI);
        ctx.strokeStyle = trail;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + tail, py - rise);
        ctx.stroke();
        ctx.fillStyle = trail;
        for (let i = 0; i < 34; i++) {
          const f = (stars[i].u + phase * 2) % 1;
          const spread = (stars[i].v - 0.5) * 16 * f;
          ctx.fillRect(px + tail * f, py - rise * f + spread, 1.2, 1.2);
        }
        const glow = ctx.createRadialGradient(px, py, 0, px, py, 11);
        glow.addColorStop(0, "#fff");
        glow.addColorStop(0.2, "#d9eaff88");
        glow.addColorStop(1, "#83b5ff00");
        ctx.fillStyle = glow;
        ctx.fillRect(px - 11, py - 11, 22, 22);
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
  "mars",
  "moon",
  "jupiter",
  "m31",
  "crab",
  "neptune",
  "sun",
];
export function Exhibits({
  solar,
  choose,
  atlas,
}: {
  atlas: React.ReactNode;
  solar: boolean;
  choose: (id: string) => void;
}) {
  const ids = solar ? solarRoute : route;
  const [index, turn] = useState(0);
  const start = useRef<number | null>(null);
  const reel = useRef<HTMLDivElement>(null);
  function step(n: number) {
    const strip = reel.current!;
    if (!reduced.matches) {
      const offset =
        strip.children[1].getBoundingClientRect().left -
        strip.children[0].getBoundingClientRect().left;
      strip.animate(
        [{ transform: `translateX(${offset * n}px)` }, { transform: "none" }],
        { duration: 400, easing: "cubic-bezier(.18,.77,.24,1)" },
      );
    }
    turn((i) => (i + n + ids.length) % ids.length);
  }
  return (
    <section className="exhibits" aria-label="精选天体">
      <div className="reelTitle">{atlas}</div>
      <button aria-label="上一组天体" onClick={() => step(-1)}>
        <ChevronLeft />
      </button>
      <div className="reelWindow">
        <div
          ref={reel}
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
      </div>
      <button aria-label="下一组天体" onClick={() => step(1)}>
        <ChevronRight />
      </button>
    </section>
  );
}
