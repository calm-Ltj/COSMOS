import { useState } from "react";
import { createRoot } from "react-dom/client";
import { catalog } from "./catalog";
import { Observation } from "./Observation";
import "./atlas.css";

function Atlas() {
  const [q, search] = useState("");
  const [b, select] = useState(
    catalog.find((b) => b.id === location.hash.slice(1)) ??
      catalog.find((b) => b.id === "earth")!,
  );
  const results = catalog.filter((b) =>
    [b.name, b.en, b.type, b.kind, ...Object.values(b.stats)]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  function open(next: typeof b) {
    select(next);
    history.replaceState(null, "", "#" + next.id);
  }
  return (
    <main>
      <header>
        <b>COSMOS　/　天体图解</b>
        <a href={"/?body=" + b.id}>进入三维探索 ↗</a>
      </header>
      <aside>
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
        <nav aria-label="天体目录">
          {results.map((item) => (
            <button
              key={item.id}
              aria-current={item === b}
              onClick={() => open(item)}
            >
              <i style={{ background: item.color }} />
              {item.name}
            </button>
          ))}
          {!results.length && (
            <button onClick={() => search("")}>没有匹配项 · 清空搜索</button>
          )}
        </nav>
      </aside>
      <article>
        <small>
          {b.kind}　/　{b.type}
        </small>
        <h1>
          {b.name} <span>{b.en}</span>
        </h1>
        <Observation key={b.id} b={b} />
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
        <p>{b.fact}</p>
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
      </article>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Atlas />);
