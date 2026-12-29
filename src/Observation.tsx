import { useState } from "react";
import type { Body } from "./catalog";

const actions: Record<string, [string, string]> = {
  earth: ["叠加云层", "白色云团遮住部分海岸。对照下方大陆，分辨云层和地表。"],
  moon: ["切换斜照", "斜光下，坑缘背光面留下的阴影更长。"],
  mercury: ["切换侧光", "看环形山的明暗边缘如何随光线改变。"],
  sun: ["显示日珥", "沿着日缘找弧形的等离子体结构。"],
  venus: ["显示逆向自转", "从太阳系北侧看，金星的自转方向与地球相反。"],
  uranus: ["标出自转轴", "自转轴几乎躺在轨道平面内。"],
  mars: ["扬起尘霾", "细尘散射光线，地表的明暗差别随之减弱。"],
  saturn: ["改变光照角度", "沿环面看球影，注意阴影如何随入射方向偏移。"],
  jupiter: ["显示相邻喷流", "大红斑北侧向西，南侧向东。箭头表示相对运动。"],
  neptune: ["显示云顶气流", "以亮云为参照，箭头示意不同纬度的气流。"],
  comet: ["区分两条尾巴", "蓝色离子尾背向太阳，尘埃尾更宽，弯向轨迹的一侧。"],
  belt: ["放大颗粒间距", "这里夸大了碎块尺寸，真实小行星之间远比图中空旷。"],
  sirius: ["辨认伴星", "主星强烈的光芒让附近暗弱的白矮星很难分辨。"],
  vega: ["转到赤道方向", "快速自转令赤道隆起，从侧面更容易看出扁平的轮廓。"],
  betel: ["叠加尘埃", "尘埃经过视线方向时会遮去部分星光。"],
  proxima: ["对照耀斑", "表面局部突然变亮，恒星整体的亮度也会增加。"],
  polaris: ["切换脉动相位", "沿示意曲线比较亮度与轮廓，振幅已夸大。"],
  mw: ["侧看星盘", "换到侧面，薄盘和中央隆起更容易区分。"],
  m31: ["叠加尘埃暗带", "尘埃遮住后方星光，沿倾斜的星盘形成暗带。"],
  m33: ["标示恒星形成区", "沿疏松的旋臂寻找年轻恒星聚集的区域。"],
  orion: ["显示四边形星团示意", "四颗主要亮星发出的紫外光使附近气体电离。"],
  crab: [
    "标示细丝与核心",
    "外层细丝来自爆发抛出的气体，中心留下高速自转的中子星。",
  ],
  blackhole: ["开启光线弯曲", "吸积盘背面的光偏折后，也能从暗影上方到达眼睛。"],
  neutron: ["显示磁场", "弧线示意磁场从一极延伸至另一极。"],
  pulsar: ["改变视线方向", "只有辐射束扫过观测者时，才会收到脉冲。"],
};

export function Observation({ b }: { b: Body }) {
  const [on, set] = useState(false);
  const { id, color } = b;
  const [label, explain] = actions[id];
  const gas = id === "orion" || id === "crab";
  const star = b.kind === "恒星";
  const planet = b.kind === "太阳系";
  const galaxy = b.kind === "星系";
  const rock = id === "moon" || id === "mercury";
  const tilt = id === "saturn" ? -15 : id === "uranus" ? 78 : 0;
  const texture = gas
    ? "/assets/nebulae/" + id + ".webp"
    : galaxy
      ? "/assets/galaxies/arms.webp"
      : "/assets/planets/" +
        (star ? "sun" : id === "jupiter" ? "jupiter-opal" : id) +
        "-1024.webp";
  const ring = (
    <ellipse
      rx="134"
      ry="32"
      fill="none"
      stroke="#d6bc99"
      strokeWidth="17"
      strokeOpacity=".86"
    />
  );
  return (
    <section className="comparison">
      <svg
        role="img"
        aria-label={b.name + "原理示意。" + (on ? explain : label + "前")}
        viewBox="0 0 360 224"
        width="100%"
        style={{ display: "block", background: "#040912", borderRadius: 14 }}
      >
        <defs>
          <clipPath id="disk">
            <circle r="72" />
          </clipPath>
          <radialGradient id="shade" cx=".33" cy=".32" r=".71">
            <stop stopColor="white" stopOpacity=".08" />
            <stop offset=".55" stopColor="#07152a" stopOpacity=".12" />
            <stop offset="1" stopColor="#010612" stopOpacity=".97" />
          </radialGradient>
          <radialGradient id="glow">
            <stop stopColor={color} />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </radialGradient>
        </defs>
        {Array.from({ length: 80 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 137) % 359}
            cy={(i * i * 27) % 223}
            r={i % 4 === 0 ? 0.85 : 0.45}
            fill="#bce0ff"
            opacity=".6"
          />
        ))}
        <g
          transform={`translate(180 112) rotate(${tilt})`}
          strokeLinecap="round"
        >
          {gas ? (
            <>
              <image
                href={texture}
                x="-180"
                y="-112"
                width="360"
                height="224"
                preserveAspectRatio="xMidYMid slice"
              />
              {on &&
                (id === "crab" ? (
                  <g fill="none" stroke="#fff3be">
                    <circle r="11" />
                    <path d="M-8 -8L-65 -62H-120 M65 57L103 75H147" />
                    <circle cx="65" cy="57" r="19" />
                  </g>
                ) : (
                  <g fill="white" stroke="#99e9ff">
                    <circle r="32" fill="none" />
                    {[
                      [-12, -8],
                      [10, -14],
                      [14, 8],
                      [-5, 13],
                    ].map(([x, y]) => (
                      <circle key={x} cx={x} cy={y} r="3" />
                    ))}
                  </g>
                ))}
            </>
          ) : galaxy ? (
            <g
              transform={`rotate(-16) scale(1 ${id === "mw" && on ? 0.14 : id === "m31" ? 0.45 : 0.8})`}
            >
              <image
                href={texture}
                x="-147"
                y="-147"
                width="294"
                height="294"
                opacity=".72"
              />
              <ellipse rx="81" ry="49" fill="url(#glow)" />
              <circle r="9" fill="#ffeac3" />
              {id === "m31" && on && (
                <path
                  d="M-144 12Q-60 55 136 18"
                  stroke="#100b0b"
                  strokeWidth="14"
                  fill="none"
                  opacity=".9"
                />
              )}
              {id === "m33" &&
                on &&
                [
                  [-45, 38],
                  [78, -18],
                  [18, -70],
                ].map(([x, y]) => (
                  <circle
                    key={x}
                    cx={x}
                    cy={y}
                    r="11"
                    fill="#fa9cbb"
                    stroke="white"
                  />
                ))}
            </g>
          ) : id === "belt" ? (
            <g transform={on ? "scale(2.5)" : undefined}>
              {Array.from({ length: 135 }, (_, i) => (
                <path
                  key={i}
                  transform={`translate(${((i * 83) % 350) - 175} ${((i * i * 43) % 130) - 65}) rotate(${i * 23})`}
                  d="M-4 0L0 -3L5 1L2 4Z"
                  fill={i % 2 ? "#baa493" : "#726960"}
                />
              ))}
            </g>
          ) : id === "comet" ? (
            <g transform="translate(-88 0)">
              <path
                d="M0 0Q119 0 240 72Q110 53 0 6"
                fill={on ? "#ffc185" : "#a5bcd1"}
              />
              <path
                d="M0 0L250 -21L234 -6Z"
                fill={on ? "#77e2ff" : "#a5bcd1"}
              />
              <circle r="42" fill="url(#glow)" />
              <circle r="7" fill="white" />
              <circle cx="-103" r="56" fill="#ffd79a" />
            </g>
          ) : id === "blackhole" ? (
            <g stroke="#ffb46a" fill="none">
              <ellipse rx="150" ry="25" strokeWidth="14" />
              <circle r="53" fill="black" stroke="#e37b3e" />
              {on && (
                <path
                  d="M-125 -13C-50 -10 -91 -79 0 -79S50 -10 125 -13"
                  strokeWidth="12"
                />
              )}
              <path d="M-150 0A150 25 0 0 0 150 0" strokeWidth="14" />
            </g>
          ) : id === "neutron" || id === "pulsar" ? (
            <>
              <circle r="56" fill="url(#glow)" />
              <circle r="24" fill="#ddf7ff" />
              {id === "neutron" &&
                on &&
                [42, 85, 132].map((x) => (
                  <path
                    key={x}
                    d={`M0 -22C${x} -116 ${x} 116 0 22C-${x} 116 -${x} -116 0 -22`}
                    fill="none"
                    stroke="#81dafa"
                  />
                ))}
              {id === "pulsar" && (
                <>
                  <path
                    d="M0 0L143 -103L161 -51Z M0 0L-143 103L-161 51Z"
                    fill="#90dfff"
                    opacity=".65"
                  />
                  <circle
                    cx="134"
                    cy={on ? -68 : 10}
                    r="7"
                    fill={on ? "white" : "#fc9a7e"}
                  />
                </>
              )}
            </>
          ) : (
            <>
              {id === "saturn" && ring}
              {star && <circle r="112" fill="url(#glow)" />}
              <g
                transform={
                  on && id === "vega"
                    ? "scale(1 .75)"
                    : on && id === "polaris"
                      ? "scale(1.12)"
                      : undefined
                }
                clipPath="url(#disk)"
              >
                <circle r="72" fill={color} />
                <image
                  href={texture}
                  x={id === "jupiter" ? -176 : -144}
                  y={id === "jupiter" ? -260 : -72}
                  width={id === "jupiter" ? 880 : 288}
                  height={id === "jupiter" ? 440 : 144}
                  opacity={star && id !== "sun" ? 0.42 : 1}
                />
                {on && id === "earth" && (
                  <image
                    href="/assets/planets/clouds-1024.webp"
                    x="-144"
                    y="-72"
                    width="288"
                    height="144"
                    style={{ mixBlendMode: "screen" }}
                  />
                )}
                {on && id === "mars" && (
                  <circle r="72" fill="#ffc58c" opacity=".64" />
                )}
                {on && id === "betel" && (
                  <ellipse
                    cy="49"
                    rx="76"
                    ry="53"
                    fill="#220e0a"
                    opacity=".81"
                  />
                )}
                {rock && (
                  <ellipse
                    cx="-15"
                    cy="6"
                    rx="24"
                    ry="20"
                    fill="#6c635f"
                    stroke="#cfc5b9"
                    strokeWidth="3"
                  />
                )}
                {rock && on && (
                  <path
                    d="M-15 -14 Q-59 6 -15 26 Q12 6 -15 -14"
                    fill="#171729"
                  />
                )}
                {planet && (
                  <circle
                    r="72"
                    fill="url(#shade)"
                    transform={rock && on ? "rotate(110)" : undefined}
                  />
                )}
              </g>
              {id === "saturn" && (
                <>
                  <path
                    d="M-134 0A134 32 0 0 0 134 0"
                    stroke="#e4cca4"
                    strokeWidth="17"
                    fill="none"
                  />
                  <path
                    d="M-134 0A134 32 0 0 0 134 0"
                    stroke="#503e31"
                    strokeWidth="2"
                    fill="none"
                  />
                  <ellipse
                    cx={on ? -83 : 83}
                    cy="25"
                    rx="24"
                    ry="8"
                    fill="#07101b"
                    opacity=".8"
                  />
                </>
              )}
              {on && id === "sun" && (
                <path
                  d="M22 -64C30 -137 121 -76 62 -32"
                  stroke="#ffa54b"
                  strokeWidth="5"
                  fill="none"
                />
              )}
              {on && id === "proxima" && (
                <path d="M25 -43L63 -99L46 -51L83 -57L42 -29Z" fill="#fff3bb" />
              )}
              {on && id === "sirius" && (
                <>
                  <circle cx="122" r="6" fill="white" />
                  <circle cx="122" r="15" stroke="#87dfff" fill="none" />
                </>
              )}
              {id === "polaris" && (
                <>
                  <path
                    d="M-135 89Q-68 57 0 89T135 89"
                    fill="none"
                    stroke="#a2e9ff"
                  />
                  <circle
                    cx={on ? -68 : 68}
                    cy={on ? 73 : 105}
                    r="6"
                    fill="white"
                  />
                </>
              )}
              {on && id === "uranus" && (
                <path
                  d="M0 -106V106"
                  stroke="white"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />
              )}
              {on && ["venus", "neptune", "jupiter"].includes(id) && (
                <path
                  d={
                    id === "venus"
                      ? "M-95 0Q0 62 95 0L80 -2M95 0L88 14"
                      : "M55 -16H-55L-44 -23M-55 -16L-44 -9M-55 42H55L44 35M55 42L44 49"
                  }
                  fill="none"
                  stroke="white"
                  strokeWidth="3"
                />
              )}
            </>
          )}
        </g>
      </svg>
      <button className="observe" aria-pressed={on} onClick={() => set(!on)}>
        {on ? "恢复原图" : label}
      </button>
      <p aria-live="polite">{on ? explain : "原理示意 · 尺度和色彩经过调整"}</p>
    </section>
  );
}
