import { ChevronUp } from "lucide-react";
import { useReducer } from "react";
import { invalidate } from "@react-three/fiber";
import type { Sim } from "./sim";
import type { Vector3 } from "three";

// Distant observer approximation. Rotate the illuminated limb towards the Sun.
export function showPhase(sun: Vector3) {
  const label = document.getElementById("lit-fraction");
  const disk = document.getElementById("lit-disk");
  if (!label || !disk) return;
  const percent = Math.round(50 * (1 + sun.z)) + "%";
  if (label.textContent !== percent) label.textContent = percent;
  const arc = Math.abs(9 * sun.z).toFixed(2);
  const shape = `M0 -9A9 9 0 0 1 0 9A${arc} 9 0 0 ${sun.z > 0 ? 1 : 0} 0 -9Z`;
  if (disk.getAttribute("d") !== shape) disk.setAttribute("d", shape);
  disk.style.transform = `rotate(${Math.atan2(-sun.y, sun.x).toFixed(3)}rad)`;
}

export function LightDial({ sim, refresh }: { sim: Sim; refresh: () => void }) {
  const orbit = sim.sunAngle === null;
  const [, update] = useReducer((n) => n + 1, 0);
  return (
    <details className="lightDial glass">
      <summary aria-label="调整光照">
        <svg width="22" height="22" viewBox="-11 -11 22 22" aria-hidden="true">
          <circle r="9" fill="#1b243b" stroke="#ffe0a766" />
          <path id="lit-disk" fill="currentColor" />
        </svg>
        <span>{orbit ? "日照" : "亮面"}</span>
        <b id="lit-fraction" />
      </summary>
      <div>
        <label>
          光源偏转 <span>{orbit ? "自动" : sim.sunAngle + "°"}</span>
          <input
            type="range"
            min="-180"
            max="180"
            disabled={orbit}
            value={sim.sunAngle ?? 0}
            aria-valuetext={(sim.sunAngle ?? 0) + "°"}
            onChange={(e) => {
              sim.sunAngle = e.currentTarget.valueAsNumber;
              update();
              invalidate();
            }}
          />
        </label>
        <button
          aria-pressed={orbit}
          onClick={() => {
            sim.sunAngle = orbit ? 0 : null;
            refresh();
          }}
        >
          跟随太阳
        </button>
        <button
          onClick={() => {
            sim.sunAngle = 0;
            refresh();
          }}
        >
          复原
        </button>
        <p>
          {orbit
            ? "按太阳系模型中的当前位置照明。"
            : "拖动星球换视角，滑动调整光向。"}
        </p>
      </div>
    </details>
  );
}
export const presets = ["经典视角", "俯视", "侧视"] as const;
export function ViewDial({
  sim,
  open,
  expand,
  apply,
}: {
  sim: Sim;
  open: boolean;
  expand: () => void;
  apply: (index: number) => void;
}) {
  return (
    <div className="views">
      <button
        className="readout"
        aria-label="切换观察视角"
        aria-expanded={open}
        onClick={expand}
      >
        <svg
          viewBox="-36 -36 72 72"
          width="62"
          height="62"
          fill="none"
          aria-hidden="true"
        >
          <circle
            r="30"
            stroke="#a0bfd8"
            strokeWidth="4"
            strokeDasharray=".6 3.327"
            opacity=".74"
          />
          <path
            d="M0 -34v7 M0 34v-7 M-34 0h7 M34 0h-7"
            stroke="#abd6ed"
            strokeWidth="1"
          />
          <g id="dial" stroke="var(--ice)" strokeWidth="1">
            <ellipse id="projection" rx="24" ry="11" />
            <path d="M0 -22v44" strokeDasharray="2 3" strokeOpacity=".7" />
            <circle cy="-20" r="2.1" fill="var(--ice)" />
            <circle r="4" fill="#ecfbff" />
          </g>
        </svg>
        <span>
          {sim.solar ||
          (sim.selected && !["mw", "m31", "m33"].includes(sim.selected))
            ? "相对缩放"
            : "示意距离"}
          <ChevronUp size={13} />
          <strong id="dist">12.90 万光年</strong>
        </span>
      </button>
      {open && (
        <div className="viewMenu glass">
          {presets.map((p, i) => (
            <button key={p} onClick={() => apply(i)}>
              <svg
                width="32"
                height="26"
                viewBox="-17 -15 34 30"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
              >
                <ellipse
                  rx="13"
                  ry={[6, 13, 2][i]}
                  transform={i === 0 ? "rotate(-24)" : ""}
                />
                <circle r="2.4" fill="currentColor" />
              </svg>
              {p}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
