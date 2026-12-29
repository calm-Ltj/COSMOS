import { ChevronUp } from "lucide-react";
import type { Sim } from "./sim";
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
