import Cover from "./Cover";
import { useState, useRef, useEffect, useReducer } from "react";
import { createRoot } from "react-dom/client";
import { invalidate } from "@react-three/fiber";
import {
  PanelRightOpen,
  EyeOff,
  Eye,
  Settings,
  Search,
  BookOpen,
  Mouse,
  Move,
  MousePointer2,
  ArrowUpRight,
  X,
  SkipBack,
  SkipForward,
  Layers,
  Plus,
  Minus,
  Maximize,
  Minimize,
  Scan,
  Pause,
  Play,
  ChevronDown,
  Orbit,
  Tags,
  Cloudy,
  Menu,
  Check,
  RotateCcw,
} from "lucide-react";
import Scene from "./Scene";
import { LightDial, ViewDial } from "./ViewDial";
import {
  initSim,
  fixedView,
  chapters,
  chapterSeconds,
  tourLength,
  setQuality,
  qualityNames,
  places,
  solarPlaces,
  reduced,
  cloudStep,
} from "./sim";
import { type Filter, byId, catalog as entries } from "./catalog";
import { Catalog, Options, Detail, About, Close, type Toggle } from "./Panels";
import { ambient, cue, soundScene } from "./audio";
import "@fontsource-variable/outfit/index.css";
import "./style.css";
import { Exhibits, Starlight } from "./Observatory";
import "./observatory.css";
import "./desktop.css";

const duration = Math.round(tourLength);
const tourDuration = [Math.floor(duration / 60), duration % 60]
  .map((n) => String(n).padStart(2, "0"))
  .join(":");

type Panel = "" | "目录" | "关于" | "设置" | "详情" | "导航";
function App() {
  const [sim] = useState(initSim);
  const [cover, setCover] = useState(
    () =>
      !sim.selected &&
      !new URLSearchParams(location.search).has("view") &&
      matchMedia("(min-width: 960px)").matches,
  );
  useEffect(() => {
    const back = () => location.reload();
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  const [, render] = useReducer((n) => n + 1, 0);
  const [panel, setPanel] = useState<Panel>(
      sim.selected && !sim.intro ? "详情" : "",
    ),
    [filter, setFilter] = useState<Filter>("全部"),
    [speed, menu] = useState(false),
    [sound, music] = useState(false);
  const [views, setViews] = useState(false);
  const [query, setQuery] = useState("");
  const [full, screen] = useState(false);
  const box = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [drawer, setDrawer] = useState<"peek" | "half" | "full">("half");
  const panelOpen = panel !== "" && panel !== "详情";
  function show(next: Panel) {
    if (!panelOpen && next && next !== "详情") {
      opener.current = document.activeElement as HTMLElement;
      menu(false);
      setViews(false);
      setLayers(false);
    }
    setPanel(next);
  }
  useEffect(() => {
    const el = box.current;
    if (panelOpen && el) {
      const target =
        panel === "目录" && matchMedia("(pointer:fine)").matches
          ? el.querySelector("input")
          : el;
      target?.focus({ preventScroll: true });
    } else if (opener.current) {
      const target = opener.current;
      opener.current = null;
      if (!sim.intro && !sim.tour) {
        (target.isConnected
          ? target
          : document.querySelector<HTMLElement>(".logo")
        )?.focus({ preventScroll: true });
      }
    }
  }, [panel, panelOpen, sim]);
  const catalogScroll = useRef(0);
  const [layers, setLayers] = useState(false);
  const film = sim.intro || sim.tour;
  const selected = film ? undefined : byId[sim.selected];
  const locked = fixedView(sim.selected);
  const wasPlaying = useRef(sim.playing);
  function advance(i: number) {
    if (i < 0 || i >= chapters.length) {
      sim.tour = sim.intro = false;
      sim.playing = wasPlaying.current;
      sim.holdCamera = false;
      aim("", true);
      return;
    }
    if (!sim.tour) wasPlaying.current = sim.playing;
    const id = chapters[i][0];
    sim.study = false;
    sim.focusStart = sim.t;
    sim.tour = true;
    sim.playing = true;
    sim.holdCamera = false;
    sim.chapter = i;
    sim.tourTime = i * chapterSeconds;
    sim.selected = id;
    sim.solar = id === "sun" || byId[id].kind === "太阳系";
    sim.variant = sim.preset = 0;
    sim.action++;
    show("");
    setLayers(false);
    menu(false);
    setViews(false);
    soundScene(id);
    cue("fly");
    render();
  }
  function replay() {
    sim.study = false;
    wasPlaying.current = sim.playing;
    sim.intro = true;
    sim.introTime = 0;
    sim.selected = "earth";
    sim.solar = true;
    sim.variant = sim.preset = 0;
    sim.action++;
    show("");
    soundScene("earth");
    render();
  }
  function toggleSound() {
    ambient(!sound);
    music(!sound);
  }
  function toggleTour() {
    sim.playing = !sim.playing;
    sim.holdCamera = false;
    render();
  }
  useEffect(() => {
    let timer: number;
    const wake = () => {
      document.body.classList.remove("idle");
      clearTimeout(timer);
      timer = window.setTimeout(
        () => document.body.classList.add("idle"),
        6800,
      );
    };
    wake();
    window.addEventListener("pointermove", wake);
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, [film]);
  function flip(k: Toggle) {
    if (k === "playing" && !sim.playing && sim.later) {
      sim.later = false;
      sim.cloudOffset += cloudStep;
    }
    if (k === "orbits" && sim.solar) sim.solarOrbits = !sim.solarOrbits;
    else sim[k] = !sim[k];
    render();
  }
  function changeView(index: number) {
    sim.restoreGlobe = false;
    sim.preset = index;
    sim.action++;
    sim.quick = false;
    setViews(false);
    render();
  }
  function clean(value: boolean) {
    sim.clean = value;
    setLayers(false);
    menu(false);
    setViews(false);
    render();
  }
  function aim(id: string, quick = false) {
    if (id && panel === "目录") {
      opener.current = null;
      requestAnimationFrame(() => box.current?.focus({ preventScroll: true }));
    }
    setDrawer("half");
    if (panel === "目录") catalogScroll.current = box.current?.scrollTop ?? 0;
    sim.storm = sim.restoreGlobe = false;
    sim.jets = sim.winds = false;
    sim.later = false;
    sim.cloudOffset = 0;
    sim.study = false;
    sim.fullLight = false;
    sim.sunAngle = 0;
    sim.zoom = 1;
    sim.yaw = sim.pitch = 0;
    sim.focusStart = sim.t;
    sim.clean = false;
    sim.preset = 0;
    setViews(false);
    sim.selected = id;
    setLayers(false);
    soundScene(id);
    cue("fly");
    sim.quick = quick;
    sim.action++;
    sim.solar =
      byId[id]?.kind === "太阳系" ||
      (id === "sun" &&
        (sim.solar || (panel === "目录" && filter === "太阳系")));
    sim.variant = id === "m31" ? 1 : id === "m33" ? 2 : 0;
    sim.hover = "";
    delete document.body.dataset.hover;
    document.querySelector(".tag.hot")?.classList.remove("hot");
    show(id ? "详情" : "");
    menu(false);
    render();
  }
  function reset() {
    aim("");
  }
  function solarView() {
    aim("");
    sim.solar = true;
    render();
  }
  function homeView() {
    if (sim.solar) solarView();
    else reset();
  }
  function resetView() {
    if (selected) changeView(0);
    else homeView();
  }
  function close() {
    if (panel === "详情" && sim.storm) observeStorm(false);
    else if (panel === "详情") homeView();
    else show(selected ? "详情" : "");
  }
  function observeStorm(on: boolean) {
    setDrawer("half");
    if (!on) sim.jets = sim.winds = false;
    sim.storm = on;
    sim.restoreGlobe = !on;
    sim.action++;
    box.current?.scrollTo(0, 0);
    render();
    requestAnimationFrame(() =>
      box.current
        ?.querySelector<HTMLButtonElement>(
          on ? ".storm-tabs button[aria-pressed=true]" : ".observe",
        )
        ?.focus({ preventScroll: true }),
    );
  }
  function catalog(f: Filter) {
    setViews(false);
    if (f !== filter) {
      setQuery("");
      catalogScroll.current = 0;
    }
    setFilter(f);
    show("目录");
    menu(false);
  }
  function nav(item: string) {
    if (item === "探索") reset();
    else if (item === "关于") show("关于");
    else if (item === "太阳系") solarView();
    else catalog(item as Filter);
  }
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (cover || e.ctrlKey || e.altKey || e.metaKey) return;
      if (sim.tour || sim.intro) {
        if (e.key === "Escape") advance(-1);
        if (sim.tour) {
          if (e.key === "ArrowRight") advance(sim.chapter + 1);
          if (e.key === "ArrowLeft") advance(Math.max(0, sim.chapter - 1));
          if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
            e.preventDefault();
            toggleTour();
          }
        }
        return;
      }
      if (e.key === "Escape") {
        const light =
          document.querySelector<HTMLDetailsElement>(".lightDial[open]");
        if (light) {
          light.open = false;
          light.querySelector("summary")?.focus();
          return;
        }
        if (layers) {
          setLayers(false);
          return;
        }
        if (sim.clean) {
          clean(false);
          return;
        }
        if (views) {
          setViews(false);
          return;
        }
        if (speed) menu(false);
        else close();
        return;
      }
      if (e.target instanceof HTMLInputElement || e.isComposing) return;
      if (panelOpen) return;
      if (
        e.target instanceof HTMLElement &&
        e.target.closest("aside") &&
        e.key.startsWith("Arrow")
      )
        return;
      if (
        e.key.toLowerCase() === "h" &&
        !e.repeat &&
        (!panel || panel === "详情")
      ) {
        clean(!sim.clean);
        return;
      }
      if (sim.clean && e.key === "/") clean(false);
      if (locked && /^(Arrow.*|[rR+=-])$/.test(e.key)) return;
      switch (e.key) {
        case "/":
          e.preventDefault();
          catalog("全部");
          break;
        case " ":
          if (
            e.target instanceof HTMLButtonElement &&
            e.target.matches(":focus-visible") &&
            !sim.clean
          )
            return;
          e.preventDefault();
          flip("playing");
          break;
        case "r":
        case "R":
          resetView();
          break;
        case "=":
        case "+":
          sim.zoom *= 0.84;
          break;
        case "-":
          sim.zoom *= 1.2;
          break;
        case "ArrowUp":
          sim.pitch -= 0.09;
          break;
        case "ArrowDown":
          sim.pitch += 0.09;
          break;
        case "ArrowLeft":
          sim.yaw -= 0.09;
          break;
        case "ArrowRight":
          sim.yaw += 0.09;
          break;
      }
      if (sim.yaw || sim.pitch || sim.zoom !== 1) invalidate();
    };
    const fullscreen = () => screen(!!document.fullscreenElement);
    const motion = () => {
      if (reduced.matches && film) advance(-1);
      if (reduced.matches && sim.playing) flip("playing");
    };
    window.addEventListener("keydown", handle);
    document.addEventListener("fullscreenchange", fullscreen);
    reduced.addEventListener("change", motion);
    return () => {
      window.removeEventListener("keydown", handle);
      document.removeEventListener("fullscreenchange", fullscreen);
      reduced.removeEventListener("change", motion);
    };
  });
  useEffect(() => {
    box.current?.scrollTo(0, panel === "目录" ? catalogScroll.current : 0);
  }, [panel, selected, filter, query]);
  if (cover) {
    function enter(id = "") {
      history.pushState(null, "", id ? "?body=" + id : "?view=map");
      setCover(false);
    }
    return (
      <Cover
        go={(id) => {
          enter(id);
          aim(id, true);
        }}
        atlas={() => {
          enter();
          catalog("全部");
        }}
        settings={() => {
          enter();
          show("设置");
        }}
        about={() => {
          enter();
          show("关于");
        }}
        tour={() => {
          enter();
          advance(0);
        }}
        sound={sound}
        audio={toggleSound}
        full={full}
      />
    );
  }
  const current =
    panel === "关于"
      ? "关于"
      : panel === "目录" && filter !== "全部"
        ? filter
        : sim.solar
          ? "太阳系"
          : (selected?.kind ?? "探索");
  const navs = ["探索", "星系", "恒星", "太阳系", "深空", "关于"].map(
    (item) => (
      <button
        key={item}
        onClick={() => nav(item)}
        aria-current={item === current ? "page" : undefined}
        className={item === current ? "active" : ""}
      >
        {item}
      </button>
    ),
  );
  const tools = [
    [Tags, "labels", "标签"],
    [Cloudy, "nebula", "星云"],
    [Orbit, "orbits", "轨道"],
  ] as const;
  const atlasButton = (
    <button
      aria-label="天体图鉴"
      className="book"
      onClick={() =>
        catalog(
          query || catalogScroll.current
            ? filter
            : sim.solar
              ? "太阳系"
              : "全部",
        )
      }
    >
      <BookOpen size={20} />
      <span className="bookLabel">天体图鉴</span>
      <span className="count">
        {
          entries.filter(
            (o) => !sim.solar || o.kind === "太阳系" || o.id === "sun",
          ).length
        }
      </span>
      <ArrowUpRight size={16} />
    </button>
  );
  const openOverview = () => (sim.solar ? catalog("太阳系") : aim("mw"));
  return (
    <main
      className={
        (panel ? "open " : "") +
        (selected ? "inspect" : "") +
        (sim.clean ? " clean" : "") +
        (film ? " film" : "")
      }
      data-drawer={drawer}
      data-locked={locked}
      onClickCapture={(e) => {
        if ((e.target as HTMLElement).closest("button")) cue("tap");
      }}
      onPointerDown={(e) => {
        const light =
          document.querySelector<HTMLDetailsElement>(".lightDial[open]");
        if (light && !light.contains(e.target as Node)) light.open = false;
        if (!(e.target as HTMLElement).closest(".layers")) setLayers(false);
        if (!(e.target as HTMLElement).closest(".speed")) menu(false);
        if (!(e.target as HTMLElement).closest(".views")) setViews(false);
      }}
    >
      <div
        className="universe"
        inert={panelOpen}
        onDoubleClick={() => {
          if (selected && !locked) {
            sim.quick = true;
            sim.action++;
            invalidate();
          }
        }}
      >
        <Scene
          sim={sim}
          advance={advance}
          refresh={render}
          select={aim}
          collapsed={drawer === "peek"}
        />
      </div>
      {!sim.ready && <div className="loading">COSMOS</div>}
      {film ? (
        <div className="cinema">
          <div id="veil" />
          {sim.intro ? (
            <>
              {sim.solar && (
                <>
                  <div id="dawn" />
                  <div className="openingBrand logo">
                    <img src="/mark.svg" alt="" />
                    COSMOS
                  </div>
                </>
              )}
              <div id="opening">COSMOS</div>
              <button className="skip glass" onClick={() => advance(-1)}>
                跳过开场 <SkipForward size={15} />
              </button>
            </>
          ) : (
            <>
              <button className="skip glass" onClick={() => advance(-1)}>
                结束导览 <X size={16} />
              </button>
              <article key={sim.chapter} aria-live="polite">
                <div className="eyebrow">
                  <span>
                    {String(sim.chapter + 1).padStart(2, "0")} /{" "}
                    {chapters.length}
                  </span>
                  <span>{byId[sim.selected].name}</span>
                </div>
                <h1>{chapters[sim.chapter][1]}</h1>
                <p>{chapters[sim.chapter][2]}</p>
              </article>
              <div className="tourbar glass">
                <button
                  aria-label="上一章"
                  onClick={() => advance(Math.max(sim.chapter - 1, 0))}
                >
                  <SkipBack size={17} />
                </button>
                <button
                  onClick={toggleTour}
                  aria-label={sim.playing ? "暂停导览" : "继续导览"}
                >
                  {sim.playing ? <Pause size={17} /> : <Play size={17} />}
                </button>
                <button
                  aria-label="下一章"
                  onClick={() => advance(sim.chapter + 1)}
                >
                  <SkipForward size={17} />
                </button>
                <button onClick={toggleSound} aria-pressed={sound}>
                  声音 {sound ? "开" : "关"}
                </button>
              </div>
              <div className="chapterLinks" role="group" aria-label="导览章节">
                {chapters.map(([, title], i) => (
                  <button
                    key={title}
                    onClick={() => advance(i)}
                    aria-current={i === sim.chapter ? "step" : undefined}
                  >
                    <span>{String(i + 1).padStart(2, "0")}</span>
                    {title}
                  </button>
                ))}
              </div>
              {sim.holdCamera && (
                <button className="resume glass" onClick={toggleTour}>
                  <Play size={15} />
                  继续导览
                </button>
              )}
            </>
          )}
          <div className={sim.tour ? "meter segmented" : "meter"}>
            <div id="progress" />
          </div>
        </div>
      ) : (
        <>
          <div className="shade" />
          {!selected && !sim.clean && sim.nebula && (
            <Starlight sim={sim} active={sim.playing && !panelOpen} />
          )}
          {sim.clean && (
            <button
              className="restore glass"
              aria-label="显示界面"
              onClick={() => clean(false)}
            >
              <Eye size={17} />
              显示界面<kbd>H</kbd>
            </button>
          )}
          <div className="interface" inert={panelOpen || sim.clean}>
            <header className="flex items-center justify-between">
              <button
                className="logo"
                aria-label="返回首页"
                onClick={() => location.assign(location.pathname)}
              >
                <img src="/mark.svg" alt="" />
                COSMOS
              </button>
              <nav aria-label="探索导航">{navs}</nav>
              <div className="utils flex items-center">
                <button
                  className="find"
                  onClick={() => catalog("全部")}
                  aria-label="搜索天体"
                >
                  <Search size={18} />
                  <span>搜索天体</span>
                  <kbd>/</kbd>
                </button>
                <button
                  className="audio"
                  aria-label="环境音效"
                  title={sound ? "关闭声音" : "开启声音"}
                  aria-pressed={sound}
                  onClick={toggleSound}
                >
                  <span>
                    {[6, 15, 22, 12, 18, 9].map((h) => (
                      <i
                        key={h}
                        style={{ height: h, animationDelay: h * 0.07 + "s" }}
                      />
                    ))}
                  </span>
                </button>
                <button
                  className="settings"
                  onClick={() => (panel === "设置" ? close() : show("设置"))}
                  aria-label="探索设置"
                >
                  <Settings size={21} />
                </button>
                <button
                  className="hamb"
                  onClick={() => show("导航")}
                  aria-label="导航菜单"
                >
                  <Menu />
                </button>
              </div>
            </header>
            {!selected && (
              <section className="intro" key={String(sim.solar)}>
                <div className="eyebrow">
                  <svg
                    width="46"
                    height="16"
                    viewBox="0 0 64 16"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M8 0Q9 7 16 8Q9 9 8 16Q7 9 0 8Q7 7 8 0" />
                    <path
                      d="M21 8H64"
                      stroke="currentColor"
                      style={{ strokeWidth: 1 }}
                    />
                  </svg>
                  {sim.solar ? "SOLAR SYSTEM" : "MILKY WAY GALAXY"}
                </div>
                <h1>
                  <button onClick={openOverview}>
                    {sim.solar ? "太阳系" : "银河系"}
                  </button>
                </h1>
                <p>
                  {sim.solar
                    ? "从水星到海王星，八颗行星沿各自的轨道绕太阳运行。越靠近太阳的行星，公转周期越短。"
                    : "太阳系位于银河系的一条小旋臂上。从地球望去，星盘中的群星汇成一道朦胧的光带。"}
                </p>
                <div className="sub">
                  <div>
                    {sim.solar ? "中心恒星" : "星系类型"}
                    <strong>{sim.solar ? "太阳" : "棒旋星系"}</strong>
                  </div>
                  <div>
                    {sim.solar ? "行星数量" : "星盘直径"}
                    <strong>{sim.solar ? "8 颗" : "约 10 万光年"}</strong>
                  </div>
                  <div>
                    {sim.solar ? "日地平均距离" : "太阳距银心"}
                    <strong>{sim.solar ? "1 AU" : "约 2.6 万光年"}</strong>
                  </div>
                </div>
                <div className="destinations">
                  <button
                    className="journey"
                    aria-label="宇宙之旅"
                    onClick={() => advance(0)}
                  >
                    <Play fill="currentColor" size={15} />
                    宇宙之旅 <small>{tourDuration}</small>
                  </button>
                  <button className="more" onClick={openOverview}>
                    {sim.solar ? "太阳系图鉴" : "星系档案"}{" "}
                    <ArrowUpRight size={18} />
                  </button>
                </div>
              </section>
            )}
            <div
              className={
                "tags " +
                (sim.labels ? "" : "noText") +
                (sim.solar ? " planetary" : "")
              }
            >
              {!selected &&
                !sim.variant &&
                Object.keys(sim.solar ? solarPlaces : places).map((id) => (
                  <div
                    className={"tag " + id}
                    id={"tag-" + id}
                    key={id}
                    style={{ color: byId[id].color }}
                  >
                    <i />
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 38 31"
                      preserveAspectRatio="none"
                    >
                      <path
                        d="M8 8 L29 30 H38"
                        fill="none"
                        vectorEffect="non-scaling-stroke"
                      />
                    </svg>
                    <button
                      aria-label={byId[id].name}
                      onClick={(e) => aim(id, e.detail > 1)}
                    >
                      {byId[id].name}
                    </button>
                    <small>
                      <img alt="" src={"/exhibits/" + id + ".jpg"} />
                      <span>
                        {byId[id].en} · {byId[id].type}
                      </span>
                      <b>{Object.entries(byId[id].stats)[0].join("　")}</b>
                    </small>
                  </div>
                ))}
            </div>
            {selected?.id === "jupiter" &&
              panel === "详情" &&
              !sim.clean &&
              sim.storm &&
              sim.winds && (
                <svg
                  id="jet-arrows"
                  role="img"
                  aria-label="北侧向西，南侧向东，大红斑逆时针旋转"
                >
                  <defs>
                    <marker
                      id="arrowhead"
                      markerWidth="7"
                      markerHeight="7"
                      refX="5"
                      refY="3.5"
                      orient="auto"
                    >
                      <path d="M0 0L6 3.5L0 7L1.5 3.5Z" fill="#fff" />
                    </marker>
                  </defs>
                  {[0, 1, 2].map((i) => (
                    <path
                      key={i}
                      fill="none"
                      stroke="white"
                      markerEnd="url(#arrowhead)"
                    />
                  ))}
                </svg>
              )}
            {selected?.id === "jupiter" &&
              panel === "详情" &&
              !sim.clean &&
              !sim.storm && (
                <button
                  id="storm-pin"
                  aria-label="定位大红斑"
                  onClick={() => observeStorm(true)}
                >
                  <span>大红斑</span>
                </button>
              )}
            {panel === "详情" && drawer === "peek" && (
              <button className="reveal" onClick={() => setDrawer("half")}>
                <PanelRightOpen size={18} /> 显示资料
              </button>
            )}
            {!panelOpen && !locked && (
              <div className="rail glass">
                <button
                  title="放大 (+)"
                  aria-label="放大"
                  onClick={() => {
                    sim.zoom *= 0.8;
                    invalidate();
                  }}
                >
                  <Plus />
                </button>
                <button
                  title="缩小 (-)"
                  aria-label="缩小"
                  onClick={() => {
                    sim.zoom *= 1.25;
                    invalidate();
                  }}
                >
                  <Minus />
                </button>
                <div />
                <button
                  title="重置视角 (R)"
                  aria-label="重置视角"
                  onClick={resetView}
                >
                  {selected ? <RotateCcw /> : <Scan />}
                </button>
              </div>
            )}
            {panel === "详情" &&
              selected &&
              selected.id in solarPlaces &&
              selected.id !== "sun" &&
              !sim.clean &&
              !sim.storm && (
                <LightDial key={selected.id} sim={sim} refresh={render} />
              )}
            {!selected && (
              <Exhibits
                key={sim.solar ? "solar-strip" : "galaxy-strip"}
                solar={sim.solar}
                choose={aim}
                atlas={atlasButton}
              />
            )}
            <footer>
              {selected ? (
                atlasButton
              ) : (
                <>
                  <div className="compactBook">{atlasButton}</div>
                  <div className="gestures">
                    <span>
                      <Move size={15} />
                      拖动旋转
                    </span>
                    <span>
                      <Mouse size={16} />
                      滚轮缩放
                    </span>
                    <span>
                      <MousePointer2 size={15} />
                      点击探索
                    </span>
                  </div>
                </>
              )}
              {selected && !sim.storm && (
                <span className="sceneCaption">
                  {locked ? "固定视角　·　动态示意" : "拖动旋转　·　滚轮缩放"}
                </span>
              )}
              {!selected && (
                <ViewDial
                  open={views}
                  expand={() => setViews(!views)}
                  apply={changeView}
                />
              )}
              <div className="center">
                <div className="dock">
                  <button
                    className="play"
                    title={sim.playing ? "暂停" : "播放"}
                    aria-label={sim.playing ? "暂停" : "播放"}
                    onClick={() => flip("playing")}
                  >
                    {sim.playing ? (
                      <Pause fill="currentColor" />
                    ) : (
                      <Play fill="currentColor" />
                    )}
                  </button>
                  <div className="speed">
                    <button
                      aria-label="动画速度"
                      aria-expanded={speed}
                      onClick={() => menu(!speed)}
                    >
                      {sim.speed}×<ChevronDown size={14} />
                    </button>
                    {speed && (
                      <div className="speeds glass">
                        {[0.25, 0.5, 1, 2, 5].map((v) => (
                          <button
                            key={v}
                            onClick={() => {
                              sim.speed = v;
                              menu(false);
                            }}
                          >
                            {v}×{sim.speed === v && <Check size={14} />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="divider" />
                  {!selected && (
                    <>
                      <div className="layers">
                        <button
                          aria-expanded={layers}
                          onClick={() => setLayers(!layers)}
                          aria-label="图层"
                        >
                          <Layers size={18} />
                          <span>图层</span>
                        </button>
                        {layers && (
                          <div className="layerlist glass">
                            {tools.map(([Icon, k, label]) => (
                              <button
                                key={k}
                                className="tool"
                                aria-pressed={
                                  k === "orbits" && sim.solar
                                    ? sim.solarOrbits
                                    : sim[k]
                                }
                                onClick={() => flip(k)}
                              >
                                <Icon />
                                {label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="divider" />
                    </>
                  )}
                  <button
                    title="纯净视图 (H)"
                    aria-label="纯净视图"
                    onClick={() => clean(true)}
                  >
                    <EyeOff size={18} />
                  </button>
                  {document.fullscreenEnabled && (
                    <button
                      aria-label={full ? "退出全屏" : "全屏"}
                      title={full ? "退出全屏" : "全屏"}
                      onClick={() =>
                        full
                          ? document.exitFullscreen()
                          : document.documentElement.requestFullscreen()
                      }
                    >
                      {full ? <Minimize size={18} /> : <Maximize size={18} />}
                    </button>
                  )}
                </div>
              </div>
            </footer>
          </div>
          {panelOpen && <div className="curtain" onClick={close} />}
          <aside
            ref={box}
            tabIndex={-1}
            role={panelOpen ? "dialog" : undefined}
            aria-modal={panelOpen || undefined}
            onKeyDown={(e) => {
              if (!panelOpen || e.key !== "Tab") return;
              const items = e.currentTarget.querySelectorAll<HTMLElement>(
                "button:enabled, input, a[href]",
              );
              const first = items[0],
                last = items[items.length - 1];
              if (
                e.target === (e.shiftKey ? first : last) ||
                e.target === box.current
              ) {
                e.preventDefault();
                (e.shiftKey ? last : first)?.focus();
              }
            }}
            className={
              "glass " +
              (panel ? "shown " : "") +
              (panel === "目录" ? "left " : "") +
              (panel === "详情" ? "detail" : "")
            }
            aria-hidden={!panel || sim.clean}
            inert={sim.clean}
            aria-label={panel}
          >
            {panel && (
              <>
                {panel !== "目录" && panel !== "详情" && (
                  <Close close={close} />
                )}
                {panel === "目录" ? (
                  <Catalog
                    close={close}
                    query={(value) => {
                      catalogScroll.current = 0;
                      setQuery(value);
                    }}
                    q={query}
                    choose={aim}
                    filter={filter}
                    set={(value) => {
                      catalogScroll.current = 0;
                      setFilter(value);
                    }}
                  />
                ) : panel === "设置" ? (
                  <>
                    <Options sim={sim} flip={flip} />
                    <h3>渲染画质</h3>
                    <div className="quality">
                      {["自动", ...qualityNames].map((name, i) => (
                        <button
                          key={name}
                          aria-pressed={
                            sim.auto ? i === 0 : i === sim.quality + 1
                          }
                          onClick={() => {
                            setQuality(sim, i - 1);
                            render();
                          }}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                    <p>
                      当前为{qualityNames[sim.quality]}
                      ，画质会影响星点密度、表面细节和辉光效果。
                    </p>
                    <button className="related" onClick={replay}>
                      <RotateCcw size={16} />
                      播放开场
                    </button>
                  </>
                ) : panel === "关于" ? (
                  <About />
                ) : panel === "导航" ? (
                  <div className="mobileNav">
                    <h2>探索导航</h2>
                    {navs}
                    <button onClick={() => show("设置")}>
                      探索设置 <Settings size={18} />
                    </button>
                    <button
                      aria-pressed={sound}
                      onClick={() => {
                        ambient(!sound);
                        music(!sound);
                      }}
                    >
                      环境音效　{sound ? "开" : "关"}
                    </button>
                  </div>
                ) : (
                  selected && (
                    <Detail
                      key={selected.id}
                      b={selected}
                      choose={aim}
                      reset={close}
                      sim={sim}
                      observeStorm={observeStorm}
                      toggleTime={() => flip("playing")}
                      refresh={render}
                      solar={sim.solar}
                      drawer={drawer}
                      setDrawer={setDrawer}
                      changeView={changeView}
                    />
                  )
                )}
              </>
            )}
          </aside>
        </>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
