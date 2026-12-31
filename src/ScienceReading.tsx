import "./measurements.css";
import { catalog, type Body } from "./catalog";

export function Parameters({ values }: { values: Record<string, string> }) {
  return (
    <dl>
      {Object.entries(values).map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ScienceReading({ b }: { b: Body }) {
  return (
    <section className="research">
      <h3>延伸阅读</h3>
      <p>{b.notes.insight}</p>
      <div className="references">
        {b.notes.references.map(([name, url]) => (
          <a key={url} href={url} target="_blank" rel="noreferrer">
            {name} ↗
          </a>
        ))}
      </div>
      {"视星等" in b.notes.more && (
        <p className="note">
          视星等描述从地球看到的整体亮度，数值越小越亮。同样的光分散在更大的天区时，目标更难辨认。
        </p>
      )}
      {b.kind === "太阳系" && "逃逸速度" in b.notes.more && (
        <p className="note">
          1 AU 约为 1.496 亿千米。引力加速度与逃逸速度按赤道半径计算。巨行星以约
          1 巴气压处为参考面。数值经四舍五入。
        </p>
      )}
    </section>
  );
}

const planets = catalog.filter((body) => body.notes.gravity !== undefined);
const maximum = Math.max(...planets.map((body) => body.notes.gravity!));

export function GravityScale({ b }: { b: Body }) {
  if (b.notes.gravity === undefined) return null;
  return (
    <figure className="gravity">
      <figcaption>
        赤道引力加速度 <span>m/s²</span>
      </figcaption>
      <ol>
        {planets.map((body) => (
          <li
            key={body.id}
            aria-current={body.id === b.id ? "true" : undefined}
          >
            {body.name}
            <span aria-hidden="true">
              <i
                style={{ width: (body.notes.gravity! / maximum) * 100 + "%" }}
              />
            </span>
            {body.notes.gravity!.toFixed(2)}
          </li>
        ))}
      </ol>
      <p>
        引力加速度随质量增大而增大，随半径的平方增大而减小。土星虽比地球重得多，赤道也离中心更远，所以两者的数值很接近。
      </p>
    </figure>
  );
}
