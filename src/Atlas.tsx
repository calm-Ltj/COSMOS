import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Search, ArrowUpRight, Lightbulb } from "lucide-react";
import "@fontsource-variable/outfit/index.css";
import { catalog, searchCatalog } from "./catalog";
import { Observation } from "./Observation";
import "./atlas.css";

function Atlas() {
  const [q, search] = useState("");
  const [b, select] = useState(
    catalog.find((b) => b.id === location.hash.slice(1)) ??
      catalog.find((b) => b.id === "earth")!,
  );
  const results = searchCatalog(q);
  const list = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = list.current;
    if (!nav) return;
    const active = nav.querySelector<HTMLElement>('[aria-current="true"]');
    nav.scrollTop =
      !q && active
        ? active.offsetTop -
          nav.offsetTop -
          (nav.clientHeight - active.clientHeight) / 2
        : 0;
  }, [q, b]);
  function open(next: typeof b) {
    select(next);
    window.scrollTo(0, 0);
    history.replaceState(null, "", "#" + next.id);
  }
  return (
    <main>
      <header>
        <a className="brand" href="/">
          <img src="/mark.svg" alt="" /> COSMOS
        </a>
        <strong>天体图解</strong>
        <a href={"/?body=" + b.id}>
          进入三维探索 <ArrowUpRight size={17} />
        </a>
      </header>
      <aside>
        <label>
          <Search size={17} />
          <input
            type="search"
            aria-label="搜索天体"
            placeholder="输入天体名称、类型或编号"
            value={q}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (
                !e.nativeEvent.isComposing &&
                e.key === "Enter" &&
                results.length
              )
                open(results[0]);
            }}
          />
        </label>
        <nav ref={list} aria-label="天体目录">
          {results.map((item) => (
            <button
              key={item.id}
              aria-current={item === b}
              onClick={() => open(item)}
            >
              <img
                alt=""
                loading="lazy"
                src={"/exhibits/" + item.id + ".jpg"}
              />
              {item.name}
            </button>
          ))}
          {!results.length && (
            <button onClick={() => search("")}>没有匹配项 · 清空搜索</button>
          )}
        </nav>
      </aside>
      <article>
        <section className="reading">
          <small>
            {b.kind}　/　{b.type}
          </small>
          <h1>
            {b.name} <span>{b.en}</span>
          </h1>

          <p>{b.intro}</p>
          <p>{b.feature}</p>
          <dl>
            {Object.entries(b.stats).map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p className="fact">
            <Lightbulb size={18} />
            {b.fact}
          </p>
          <a
            href={
              b.id === "jupiter"
                ? "/assets/planets/jupiter-opal.md"
                : ["orion", "crab"].includes(b.id)
                  ? "/assets/nebulae/credits.txt"
                  : b.kind === "太阳系" || b.kind === "恒星"
                    ? "/assets/planets/sources.md"
                    : "/"
            }
          >
            {b.kind === "星系" ||
            (b.kind === "深空" && !["orion", "crab"].includes(b.id))
              ? "艺术示意 · 返回星图"
              : "影像与材质说明 ↗"}
          </a>
        </section>
        <Observation key={b.id} b={b} />
      </article>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Atlas />);
