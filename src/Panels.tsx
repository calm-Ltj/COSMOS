import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Crosshair,
  PanelRightClose,
  Search,
  X,
  Orbit,
  BookOpen,
  SlidersHorizontal,
  Info,
} from "lucide-react";
import {
  catalog,
  byId,
  matches,
  searchCatalog,
  kinds,
  type Filter,
  type Body,
} from "./catalog";
import { Parameters, ScienceReading, GravityScale } from "./ScienceReading";
import { fixedView, type Sim } from "./sim";
type Shared = { choose: (id: string) => void };
export function Catalog({
  filter: k,
  choose,
  set,
  q,
  query,
  close,
}: {
  close: () => void;
  filter: Filter;
  set: (f: Filter) => void;
  q: string;
  query: (s: string) => void;
} & Shared) {
  const data = searchCatalog(q, k);
  return (
    <>
      <div className="catalogHeader">
        <Close close={close} />
        <div className="eyebrow">ATLAS</div>
        <h2>
          天体图鉴 <span className="quantity">{data.length}</span>
        </h2>
        <div className="search">
          <Search size={18} />
          <input
            aria-label="搜索天体"
            value={q}
            placeholder="搜索名称、类型或编号"
            onChange={(e) => query(e.target.value)}
            onKeyDown={(e) => {
              if (
                !e.nativeEvent.isComposing &&
                e.key === "Enter" &&
                data.length
              ) {
                e.preventDefault();
                choose(data[0].id);
              }
            }}
          />
          {q && (
            <button aria-label="清空搜索" onClick={() => query("")}>
              <X size={16} />
            </button>
          )}
        </div>
        <div className="tabs flex">
          {kinds.map((v) => (
            <button key={v} aria-pressed={k === v} onClick={() => set(v)}>
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="atlasGrid">
        {data.map((b) => (
          <button key={b.id} className="entry" onClick={() => choose(b.id)}>
            <img
              alt=""
              width="520"
              height="420"
              loading="lazy"
              src={`/exhibits/${b.id}.jpg`}
            />
            <span>
              {b.name}
              <small>{b.en}</small>
            </span>
            <em>{b.type}</em>
          </button>
        ))}
      </div>
      {!data.length && (
        <div className="empty">
          <p role="status">没有匹配的天体</p>
          {q && <button onClick={() => query("")}>清空关键词</button>}
          <button
            onClick={() => {
              query("");
              set("全部");
            }}
          >
            查看全部
          </button>
        </div>
      )}
    </>
  );
}
function Spectrum({ b }: { b: Body }) {
  const types = "OBAFGKM".split("");
  const spectral = Object.entries(b.stats).find(([k]) =>
    k.includes("光谱"),
  )?.[1][0];
  if (!spectral) return null;
  return (
    <div className="spectrum">
      <span>光谱序列 · 从高温到低温</span>
      <div>
        <i
          style={{
            left: ((types.indexOf(spectral) + 0.5) / types.length) * 100 + "%",
          }}
        />
      </div>
      <small>
        {types.map((t) => (
          <b key={t} style={{ color: t === spectral ? "white" : undefined }}>
            {t}
          </b>
        ))}
      </small>
    </div>
  );
}
const questions: Record<string, string> = {
  mw: "银河系的旋臂里有什么？",
  m31: "为什么星盘上有暗带？",
  m33: "亮斑为什么沿着旋臂分布？",
  sun: "太阳表面为什么像一粒粒米？",
  sirius: "天狼星只有一颗吗？",
  vega: "织女星的两极和赤道一样热吗？",
  betel: "参宿四为什么会忽明忽暗？",
  polaris: "北极星的亮度会变化吗？",
  proxima: "暗淡的比邻星也会爆发耀斑吗？",
  mercury: "水星表面留下了哪些撞击痕迹？",
  venus: "为什么看不到金星的地表？",
  earth: "昼与夜的边界在哪里？",
  jupiter: "木星的条纹为什么朝不同方向运动？",
  moon: "月球上的暗色区域是海洋吗？",
  mars: "河谷和湖床留下了什么证据？",
  saturn: "土星环是一个整体吗？",
  uranus: "天王星为什么呈蓝绿色？",
  neptune: "海王星的云层之下有什么？",
  belt: "小行星都是球形的吗？",
  comet: "彗星为什么有两条不同的尾巴？",
  blackhole: "为什么能看到吸积盘的背面？",
  neutron: "中子星的内部是什么样的？",
  pulsar: "两束辐射如何扫过太空？",
  orion: "是谁照亮了这片星云？",
  crab: "星云里的蓝光从哪里来？",
};
// Compare the same view at the current instant without starting playback.
const observations: Record<string, [string, string, string, string]> = {
  mercury: [
    "常规光照",
    "低角度光照",
    "沿晨昏线找环形坑，比较坑壁两侧的明暗。",
    "水星的坑缘挡住低斜的阳光，坑底的阴影随之拉长。",
  ],
  moon: [
    "常规光照",
    "低角度光照",
    "先找暗色的月海，再看看周围的高地。",
    "月海相对平坦。低角度光照下，附近高地密集的撞击坑更容易辨认。",
  ],
  mars: [
    "常规光照",
    "低角度光照",
    "沿赤道附近的深色长痕寻找水手谷。",
    "斜射的光照亮一侧谷壁，另一侧落入阴影。地形起伏已放大。",
  ],
  saturn: [
    "低角度日照",
    "高角度日照",
    "找出明亮的 B 环与外侧 A 环之间的暗带，也就是卡西尼环缝。",
    "光线从更高处照来。观察环影在云层上移向哪里，再找土星落在光环上的影子。",
  ],
  venus: [
    "增强云纹",
    "近似自然色",
    "云纹经过增强，便于追踪随风流动的硫酸云。",
    "可见光下金星近乎乳白，云层的明暗差别很小。",
  ],
  uranus: [
    "增强云纹",
    "近似自然色",
    "沿细环的垂直方向看，寻找浅色极冠和边缘的窄云带。",
    "淡蓝绿色来自大气对阳光的吸收和散射。极区云雾让一端显得更白。",
  ],
  neptune: [
    "增强云纹",
    "近似自然色",
    "寻找暗斑边的亮云。这里重现的是历史风暴形态，暗斑会形成，也会消散。",
    "肉眼所见的海王星更接近天王星的蓝绿色，暗斑和云带也更难分辨。",
  ],
  sun: [
    "活动结构",
    "白光光球",
    "日缘外的弧形结构是日珥。这里把不同层次的活动合在一幅示意图中。",
    "黑子比周围光球温度低，显得暗。放大后可比较黑子中央的本影和外侧较亮的半影。",
  ],
};
export function Detail({
  b,
  choose,
  reset,
  solar,
  sim,
  observeStorm,
  refresh,
  toggleTime,
  drawer,
  setDrawer,
  changeView,
}: {
  b: Body;
  reset: () => void;
  solar: boolean;
  sim: Sim;
  observeStorm: (on: boolean) => void;
  refresh: () => void;
  toggleTime: () => void;
  drawer: "peek" | "half" | "full";
  setDrawer: (value: "peek" | "half" | "full") => void;
  changeView: (preset: number) => void;
} & Shared) {
  const family = catalog.filter((o) => matches(o, solar ? "太阳系" : b.kind));
  const current = family.indexOf(b);
  const cycle = (step: number) =>
    choose(family[(current + family.length + step) % family.length].id);
  const jupiter = b.id === "jupiter";
  const observation = observations[b.id];
  const comparesLight = ["moon", "mars", "mercury", "saturn"].includes(b.id);
  const info = (
    <>
      <Spectrum b={b} />
      <ScienceReading b={b} />
      <details className="question">
        <summary>关于{b.name}，还有哪些观察线索？</summary>
        <p>{b.fact}</p>
      </details>
      <h3>
        <BookOpen />
        相关天体
      </h3>
      <div className="flex gap-2">
        {b.related.map((id) => (
          <button className="related" key={id} onClick={() => choose(id)}>
            <img loading="lazy" alt="" src={"/exhibits/" + id + ".jpg"} />
            {byId[id].name}
            <ChevronRight size={14} />
          </button>
        ))}
      </div>
      <a className="source diagramLink" href={"/atlas.html#" + b.id}>
        查看{b.name}互动图解 ↗
      </a>
      <p className="note">
        {b.id === "blackhole"
          ? "简化光线追踪 · 吸积盘示意"
          : b.kind === "星系" || (b.kind === "恒星" && b.id !== "sun")
            ? "艺术重建"
            : ["crab", "orion"].includes(b.id)
              ? "观测影像 · 气体运动与纵深为加速示意"
              : "三维示意"}{" "}
        · 空间尺度和运动速度经过调整。
      </p>
      {["crab", "orion"].includes(b.id) && (
        <a
          className="source"
          href="/assets/nebulae/credits.txt"
          target="_blank"
          rel="noreferrer"
        >
          星云影像来源 ↗
        </a>
      )}
      {(b.id === "sun" ||
        (b.kind === "太阳系" && !["belt", "comet"].includes(b.id))) && (
        <a
          className="source"
          href="/assets/planets/sources.md"
          target="_blank"
          rel="noreferrer"
        >
          天体贴图来源 ↗
        </a>
      )}
    </>
  );
  return (
    <>
      <div className="cycle">
        <button
          className="sheetSize"
          aria-label={drawer === "full" ? "恢复半屏" : "展开资料"}
          onClick={() => setDrawer(drawer === "full" ? "half" : "full")}
        >
          {drawer === "full" ? <ChevronDown /> : <ChevronUp />}
        </button>
        <button
          className="sheetSize fold"
          title="收起资料"
          aria-label={drawer === "peek" ? "显示资料" : "收起资料"}
          onClick={() => setDrawer(drawer === "peek" ? "half" : "peek")}
        >
          <PanelRightClose size={17} />
        </button>
        <span className="family">{solar ? "太阳系" : b.kind}　/　档案</span>
        <button onClick={() => cycle(-1)} aria-label="上一个天体">
          <ChevronLeft size={17} />
        </button>
        <span>
          {String(current + 1).padStart(2, "0")}
          <em> / {String(family.length).padStart(2, "0")}</em>
        </span>
        <button aria-label="下一个天体" onClick={() => cycle(1)}>
          <ChevronRight size={17} />
        </button>
        <Close close={reset} />
      </div>
      <div className="identity" aria-live="polite">
        <div className="eyebrow">{b.en.toUpperCase()}</div>
        <h2 className="title">{b.name}</h2>
        <div className="kind">
          <i className="dot" style={{ color: b.color }} />
          {b.type}
        </div>
      </div>
      {!sim.storm && (
        <section className="briefing">
          <p>{b.intro}</p>
          <h3>{questions[b.id]}</h3>
          <p>{b.feature}</p>
          <div className="measureTitle">
            关键参数<span>DATA</span>
          </div>
          <Parameters values={b.stats} />
          <details className="extended">
            <summary>
              更多参数 <span>+ {Object.keys(b.notes.more).length}</span>
            </summary>
            <Parameters values={b.notes.more} />
            <GravityScale b={b} />
          </details>
        </section>
      )}
      {jupiter ? (
        <section className="weather">
          {sim.storm ? (
            <div className="storm-tabs">
              {["大红斑", "相邻喷流"].map((name, i) => (
                <button
                  key={name}
                  aria-pressed={sim.jets === !!i}
                  onClick={() => {
                    sim.jets = !!i;
                    refresh();
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          ) : null}
          <p aria-live="polite">
            {sim.storm
              ? sim.jets
                ? "盯住红斑上下的两缕白云，比较它们的移动方向。"
                : "沿着红斑的边缘看一圈，找出绕着中心旋转的云丝。"
              : "找一找南半球的橙红色椭圆。靠近它，观察相邻两条云带的运动。"}
          </p>
          {sim.storm && (
            <>
              <div className="storm-time">
                <button className="storm-play" onClick={toggleTime}>
                  {sim.playing ? "暂停演示" : "播放演示"}
                </button>
                {(!sim.playing || sim.low) && (
                  <>
                    <span role="status">{sim.later ? "时刻二" : "时刻一"}</span>
                    <button
                      onClick={() => {
                        sim.playing = false;
                        sim.later = !sim.later;
                        refresh();
                      }}
                    >
                      {sim.later ? "前一时刻" : "后一时刻"}
                    </button>
                  </>
                )}
              </div>
              <button
                className="observe"
                aria-pressed={sim.winds}
                onClick={() => {
                  sim.winds = !sim.winds;
                  refresh();
                }}
              >
                <Orbit size={18} />
                显示风向
                <span aria-hidden="true">{sim.winds ? "已开" : "已关"}</span>
              </button>
              <div role="status">
                {sim.winds && (
                  <p className="wind-key">
                    北侧向西 · 南侧向东 · 红斑逆时针旋转
                  </p>
                )}
              </div>
              <details>
                <summary>为什么</summary>
                <p>
                  木星大气里有一股股沿东西方向吹的强风，叫作喷流。红斑北边的云向西移动，南边的云向东移动。夹在两股气流之间的大红斑是一场巨大的反气旋风暴。
                </p>
                <p>箭头表示方向，动画经过加速，不能用它测量实际风速。</p>
                <a
                  href="https://science.nasa.gov/photojournal/jets-at-jupiter/"
                  target="_blank"
                  rel="noreferrer"
                >
                  NASA · 木星喷流图解 ↗
                </a>
              </details>
            </>
          )}
          {!sim.storm && (
            <button className="observe" onClick={() => observeStorm(true)}>
              <Crosshair size={17} />
              观察大红斑
            </button>
          )}
          <small>哈勃观测影像 · 2019　/　运动加速示意</small>
          <details>
            <summary>影像来源</summary>
            <p>
              哈勃 OPAL 多次曝光拼合，发布于 2019 年 8
              月。极区采用邻近云带补绘，色彩、光照与云层运动为示意。
            </p>
            <a
              href="https://science.nasa.gov/asset/hubble/jupiter-global-map-2019/"
              target="_blank"
              rel="noreferrer"
            >
              NASA、ESA、A. Simon 与 M. H. Wong ↗
            </a>
          </details>
          {sim.storm ? (
            <details>
              <summary>天体资料</summary>
              <Parameters values={{ ...b.stats, ...b.notes.more }} />
              {info}
            </details>
          ) : (
            info
          )}
        </section>
      ) : (
        <section className="facts">
          {observation && !(sim.fullLight && comparesLight) && (
            <div className="comparison-view">
              <h3>
                <SlidersHorizontal />
                观测对照
              </h3>
              <div role="group" aria-label={b.name + "观测对照"}>
                {observation.slice(0, 2).map((name, index) => (
                  <button
                    key={name}
                    aria-pressed={
                      (!comparesLight || sim.sunAngle !== null) &&
                      sim.study === !!index
                    }
                    onClick={() => {
                      if (comparesLight) sim.sunAngle = 0;
                      sim.study = !!index;
                      refresh();
                    }}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <p aria-live="polite">
                {comparesLight && sim.sunAngle === null
                  ? "当前跟随太阳，选择上方任一光照可回到对照模式。"
                  : observation[sim.study ? 3 : 2]}
              </p>
            </div>
          )}
          {b.kind === "星系" && (
            <button
              className="observe"
              onClick={() => changeView(sim.preset === 1 ? 2 : 1)}
            >
              <Orbit size={18} />
              {sim.preset === 1 ? "侧看星盘" : "俯瞰星盘"}
            </button>
          )}
          {info}
        </section>
      )}
      <div className="actions">
        <button onClick={reset}>
          <ArrowLeft />
          {sim.storm ? "返回木星" : solar ? "返回太阳系" : "返回星系"}
        </button>
        {!fixedView(b.id) && (
          <button
            onClick={() => (sim.storm ? observeStorm(true) : changeView(0))}
          >
            <Crosshair />
            重新聚焦
          </button>
        )}
      </div>
    </>
  );
}
export function Options({
  sim,
  flip,
}: {
  sim: Sim;
  flip: (k: Toggle) => void;
}) {
  return (
    <>
      <h2>
        <SlidersHorizontal />
        探索设置
      </h2>
      {(
        [
          ["labels", "天体名称"],
          ["nebula", "星云与星尘"],
          ["orbits", "轨道辅助线"],
          ["bloom", "辉光效果"],
        ] as const
      ).map(([k, name]) => (
        <button
          className="option"
          role="switch"
          aria-checked={
            k === "bloom"
              ? sim.bloom && !sim.low
              : k === "orbits" && sim.solar
                ? sim.solarOrbits
                : sim[k]
          }
          key={k}
          disabled={k === "bloom" && sim.low}
          onClick={() => flip(k)}
        >
          {name}
          <i />
        </button>
      ))}
    </>
  );
}
export type Toggle = "bloom" | "labels" | "orbits" | "nebula" | "playing";
function Guide() {
  return (
    <>
      <h3>操作指南</h3>
      <p>
        点击天体打开资料，拖动或使用方向键转动观察，滚轮或 + / −
        键缩放。资料栏左上角可收起资料。星云与黑洞保持固定视角，可以播放、变速或暂停。
      </p>
      <p>
        行星和月球默认使用动态日照，点击亮面比例可调整光向。「全貌观察」会用柔光照亮背面，方便比较地貌。总览右下角的「视角」可切换取景，导览中用左右方向键切换章节。
      </p>
      <div className="guideKeys">
        {[
          ["搜索天体", "/"],
          ["纯净视图", "H"],
          ["重置镜头", "R"],
          ["播放或暂停", "空格"],
          ["旋转视角", "方向键"],
          ["关闭面板", "Esc"],
        ].map(([name, key]) => (
          <div key={key}>
            {name}
            <kbd>{key}</kbd>
          </div>
        ))}
      </div>
    </>
  );
}
export function About() {
  return (
    <>
      <h2>
        <Info />
        关于 COSMOS
      </h2>
      <p>
        从银河系的旋臂出发，追踪一颗恒星，再看看太阳系里的邻居。通过天体图鉴，你也可以直接前往另外两个星系。
      </p>
      <Guide />
      <h3>怎样读这幅星图</h3>
      <p>
        星盘和恒星绕银心的运动、行星自转和日照变化采用不同的演示时标。默认光源从便于辨识细节的角度开始移动。「跟随太阳」按模型中的日心位置照明。亮面比例采用远距离观察的近似值。
      </p>
      <p>
        星系为艺术重建。星云采用观测影像，行星表面结合实测资料和艺术贴图，光照及黑洞引力透镜为实时模拟。为便于点选，恒星分散标记在星盘上。相对位置、轨道、大小和观测距离均为示意，不能用于定位或测量。太阳系仅展示部分天体。标签和轨道辅助线在总览中显示。
      </p>
      <h3>天文资料参考</h3>
      <p className="links">
        <a
          href="https://science.nasa.gov/sun/facts/"
          target="_blank"
          rel="noreferrer"
        >
          NASA · 太阳
        </a>
        <a
          href="https://science.nasa.gov/solar-system/"
          target="_blank"
          rel="noreferrer"
        >
          NASA · 太阳系
        </a>
        <a
          href="https://science.nasa.gov/universe/galaxies/"
          target="_blank"
          rel="noreferrer"
        >
          NASA · 星系
        </a>
        <a
          href="https://supernova.eso.org/exhibition/0404/?lang=en"
          target="_blank"
          rel="noreferrer"
        >
          ESO · 恒星距离
        </a>
        <a href="/assets/planets/sources.md" target="_blank" rel="noreferrer">
          NASA 与 Solar System Scope · 天体贴图及授权
        </a>
        <a href="/assets/nebulae/credits.txt" target="_blank" rel="noreferrer">
          星云影像 · 来源与署名
        </a>
      </p>
    </>
  );
}
export function Close({ close }: { close: () => void }) {
  return (
    <button aria-label="关闭" className="close" onClick={close}>
      <X size={20} />
    </button>
  );
}
