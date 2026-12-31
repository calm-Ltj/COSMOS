import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  Search,
  Play,
  AudioLines,
  Settings,
  Maximize,
  Minimize,
  Orbit,
} from "lucide-react";
import { byId } from "./catalog";
import "./cover.css";

const issues = [
  [
    "saturn",
    "06",
    "远看连成一片的光环，其实由无数冰粒和岩石碎片组成。环间的暗缝，藏着卫星引力留下的痕迹。",
  ],
  [
    "earth",
    "03",
    "从太空看，昼与夜的边界是一条柔和的弧线。沿着这条晨昏线，有些地方迎来清晨，有些地方正走入黄昏。",
  ],
  [
    "mars",
    "04",
    "火星的红色来自富含氧化铁的尘土。沿着干涸的河谷回望，可以追溯液态水曾在地表流淌的年代。",
  ],
  [
    "jupiter",
    "05",
    "相邻纬度的风朝不同方向吹动，在木星表面织出明暗相间的云带。找找南半球那场延续百年的风暴。",
  ],
] as const;
const picks = [
  ["earth", "蓝色星球"],
  ["mars", "红色荒野"],
  ["orion", "恒星的摇篮"],
  ["m31", "银河近邻"],
  ["moon", "月面往事"],
  ["jupiter", "风暴之眼"],
  ["crab", "超新星遗迹"],
  ["sun", "太阳表面"],
];
type Props = {
  go: (id: string) => void;
  atlas: () => void;
  tour: () => void;
  settings: () => void;
  about: () => void;
  sound: boolean;
  audio: () => void;
  full: boolean;
};
export default function Cover({
  go,
  atlas,
  tour,
  settings,
  about,
  sound,
  audio,
  full,
}: Props) {
  const [index, set] = useState(0);
  const [id, number, copy] = issues[index],
    body = byId[id];
  function step(delta: number) {
    set((i) => (i + delta + issues.length) % issues.length);
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "/") {
        e.preventDefault();
        atlas();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [atlas]);
  return (
    <div
      className="cover"
      onMouseMove={(e) => {
        const el = e.currentTarget;
        el.style.setProperty(
          "--px",
          (e.clientX / innerWidth - 0.5) * 14 + "px",
        );
        el.style.setProperty(
          "--py",
          (e.clientY / innerHeight - 0.5) * 10 + "px",
        );
      }}
    >
      <div className="spread">
        <div className="skyPhoto" />
        <div className="mast">
          <button className="wordmark" onClick={() => set(0)}>
            <img src="/mark.svg" alt="" />
            COSMOS
          </button>
          <div className="links" role="navigation" aria-label="首页导航">
            <button aria-current="page" onClick={() => set(0)}>
              首页
            </button>
            <button onClick={() => go("")}>3D 星图</button>
            <button onClick={atlas}>天体图鉴</button>
            <button onClick={tour}>星际导览</button>
            <button onClick={about}>关于</button>
          </div>
          <div className="coverTools">
            <button onClick={atlas} aria-label="搜索天体" title="搜索天体 (/)">
              <Search />
            </button>
            <button
              onClick={audio}
              aria-label="环境音效"
              aria-pressed={sound}
              title={sound ? "关闭环境音" : "开启环境音"}
            >
              <AudioLines />
            </button>
            <button onClick={settings} aria-label="探索设置" title="探索设置">
              <Settings />
            </button>
            {document.fullscreenEnabled && (
              <button
                aria-label={full ? "退出全屏" : "全屏"}
                onClick={() =>
                  full
                    ? document.exitFullscreen()
                    : document.documentElement.requestFullscreen()
                }
              >
                {full ? <Minimize /> : <Maximize />}
              </button>
            )}
          </div>
        </div>
        <div className="planetStage">
          <img
            className={"orbPhoto " + id}
            key={id}
            src={"/cover/" + id + ".webp"}
            alt={body.name + "光照模拟图"}
          />
        </div>
        <div className="story" key={index} aria-live="polite">
          <div className="folio">
            <span /> SOLAR SYSTEM　/　{number}
          </div>
          <div className="headline" role="heading" aria-level={1}>
            {body.name}
            <em>{body.en}</em>
          </div>
          <div className="summary">{copy}</div>
          <div className="cta">
            <button onClick={() => go(id)}>
              <Orbit size={19} />
              探索{body.name}
              <ArrowUpRight size={17} />
            </button>
            <button onClick={tour}>
              <span>
                <Play size={13} fill="currentColor" />
              </span>
              播放导览
            </button>
          </div>
        </div>
        <div className="pager">
          <b>0{index + 1}</b>
          <div>
            <i style={{ width: (index + 1) * 25 + "%" }} />
          </div>
          04
          <button aria-label="上一颗行星" onClick={() => step(-1)}>
            <ArrowLeft />
          </button>
          <button aria-label="下一颗行星" onClick={() => step(1)}>
            <ArrowRight />
          </button>
        </div>
      </div>
      <div className="collection">
        <div className="collectionTitle">
          <strong>精选天体</strong>
          <span>FEATURED</span>
          <button onClick={atlas}>
            全部图鉴 <ArrowRight size={17} />
          </button>
        </div>
        <div className="photoGrid">
          {picks.map(([key, caption]) => {
            const entry = byId[key];
            return (
              <button key={key} onClick={() => go(key)}>
                <img loading="lazy" src={"/exhibits/" + key + ".jpg"} alt="" />
                <ArrowUpRight size={18} />
                <span>
                  {entry.name}
                  <small>{caption}</small>
                </span>
              </button>
            );
          })}
        </div>
        <div className="credits">
          COSMOS　 /　影像为天体模拟与合成示意　 ·　纹理来自 NASA、
          <a href="https://www.solarsystemscope.com/textures/">
            Solar System Scope
          </a>{" "}
          (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)
        </div>
      </div>
    </div>
  );
}
