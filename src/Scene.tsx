import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Line } from "@react-three/drei";
import type { OrbitControls as Controls } from "three-stdlib";
import * as T from "three";
import { startLabels } from "./labels";
import { Galaxy, Space, prepareGalaxy } from "./Galaxy";
import { Globe } from "./Globe";
import { spin, tilt, stormNormal } from "./jupiter";
import { DeepSky, Belt } from "./DeepSky";
import {
  home,
  chapterSeconds,
  chapters,
  special,
  fixedView,
  moonOrbit,
  location,
  places,
  solarPlaces,
  bodySize,
  reduced,
  type Sim,
} from "./sim";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

function Bloom() {
  const { gl, scene, camera, size } = useThree();
  const chain = useMemo(() => {
    const composer = new EffectComposer(gl);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.19, 0.56, 0.85);
    composer.addPass(bloom);
    return { composer, bloom };
  }, [gl, scene, camera]);
  useEffect(() => {
    chain.composer.setPixelRatio(gl.getPixelRatio());
    chain.composer.setSize(size.width, size.height);
  }, [size, chain, gl]);
  useEffect(
    () => () => {
      chain.bloom.dispose();
      chain.composer.dispose();
    },
    [chain],
  );
  useFrame(() => chain.composer.render(), 1);
  return null;
}
function MoonOrbit({ sim }: { sim: Sim }) {
  const ref = useRef<T.Group>(null!);
  const points = useMemo(
    () =>
      Array.from(
        { length: 97 },
        (_, i) =>
          new T.Vector3(
            moonOrbit * Math.cos((i * Math.PI) / 48),
            moonOrbit * Math.sin((i * Math.PI) / 48),
            0,
          ),
      ),
    [],
  );
  useFrame(() => {
    location("earth", sim, ref.current.position);
  });
  return (
    <group ref={ref}>
      <Line
        points={points}
        lineWidth={1}
        color="#92d8ff"
        transparent
        opacity={0.32}
        depthWrite={false}
      />
    </group>
  );
}
function Orbits({ sim }: { sim: Sim }) {
  const ids = sim.solar
    ? Object.keys(solarPlaces).filter((key) => key !== "sun" && key !== "moon")
    : Object.keys(places);
  return ids.map((id) => {
    const [x, y, z] = (sim.solar ? solarPlaces : places)[id],
      r = Math.hypot(x, y);
    const points = Array.from(
      { length: 193 },
      (_, i) =>
        new T.Vector3(
          r * Math.cos((i * Math.PI) / 96),
          r * Math.sin((i * Math.PI) / 96),
          z,
        ),
    );
    return (
      <Line
        key={id}
        points={points}
        color="#92d8ff"
        transparent
        lineWidth={1}
        opacity={id === sim.selected ? 0.13 : 0.225}
        depthWrite={false}
      />
    );
  });
}

type Props = {
  collapsed: boolean;
  advance: (index: number) => void;
  refresh: () => void;
  sim: Sim;
  select: (id: string, quick?: boolean) => void;
};
function Universe({ sim, select, advance, refresh, collapsed }: Props) {
  const ctrl = useRef<Controls>(null!),
    plane = useRef<T.Group>(null!);
  const cam = useThree((s) => s.camera) as T.PerspectiveCamera;
  const invalidate = useThree((s) => s.invalidate);
  // UI changes also update the mutable simulation while playback is paused.
  useEffect(() => invalidate());
  const { width: w, height: h } = useThree((s) => s.size);
  const track = useMemo(
    () => ({
      id: -1,
      subject: "",
      lift: 0,
      resume: 1,
      overview: new T.Vector3(),
      wasStorm: false,
      lastEnd: 0,
      lastAzimuth: 0,
      axis: new T.Vector3(0, 1, 0),
      right: new T.Vector3(1, 0, 0),
      identity: new T.Quaternion(),
      following: false,
      turning: false,
      t: 1,
      from: new T.Vector3(),
      offset: new T.Vector3(),
      prev: new T.Vector3(),
      dest: new T.Vector3(),
      delta: new T.Vector3(),
      v: new T.Vector3(),
      direction: new T.Vector3(),
      normal: new T.Vector3(),
      inverse: new T.Quaternion(),
      sx: 0,
      sy: 0,
      bx: 0,
      by: 0,
    }),
    [],
  );
  const active = sim.solar ? solarPlaces : places;
  useEffect(() => {
    if (sim.intro) prepareGalaxy();
  }, [sim.intro]);
  useFrame((_, dt) => {
    const c = ctrl.current,
      a = track;
    if (!c) return;
    startLabels(w, h, sim);
    const film = sim.intro || sim.tour;
    const timeStep = Math.min(0.35, dt);
    if (!sim.ready) {
      sim.ready = true;
      refresh();
      dt = 0;
    }
    if (sim.intro) {
      sim.introTime += dt === 0 ? 0 : timeStep;
      if (sim.introTime >= 8) {
        advance(-1);
        return;
      }
      if (sim.introTime >= 5.3 && sim.solar) {
        sim.selected = "";
        sim.solar = false;
        sim.action++;
        refresh();
        return;
      }
    }
    if (sim.tour && sim.playing) {
      sim.tourTime += timeStep;
      if (sim.tourTime >= (sim.chapter + 1) * chapterSeconds) {
        advance(sim.chapter + 1);
        return;
      }
    }
    const shot = sim.tourTime - sim.chapter * chapterSeconds;
    if (film) {
      const bar = document.getElementById("progress");
      if (bar)
        bar.style.transform =
          "scaleX(" +
          (sim.intro
            ? sim.introTime / 8
            : sim.tourTime / (chapters.length * chapterSeconds)) +
          ")";
      const title = document.getElementById("opening");
      if (title)
        title.style.opacity = String(
          T.MathUtils.smoothstep(sim.introTime, 5.4, 6.45) *
            (1 - T.MathUtils.smoothstep(sim.introTime, 7.32, 8)),
        );
      const veil = document.getElementById("veil");
      if (veil)
        veil.style.opacity = String(
          sim.intro
            ? 1 -
                T.MathUtils.smoothstep(
                  Math.abs(sim.introTime - 5.3),
                  0.08,
                  0.56,
                )
            : !sim.playing || reduced.matches
              ? 0
              : 1 -
                T.MathUtils.smoothstep(
                  Math.min(shot, chapterSeconds - shot),
                  0.06,
                  0.64,
                ),
        );
    }
    if (sim.intro || sim.playing)
      sim.t += Math.min(dt, 0.12) * (film ? 1 : sim.speed);
    const deep = special(sim.selected);
    const fixed = fixedView(sim.selected);
    const sidebar =
      !film && w > 720 && !collapsed && !sim.clean && sim.selected
        ? Math.min(544, Math.max(390, w * 0.35))
        : 0;
    const focus = sim.selected in (sim.solar ? solarPlaces : places);
    const mobile = w <= 720 && h >= w;
    const wide = w >= 960 && h > 540;
    const d0 =
        home(w, h) *
        (sim.solar
          ? wide
            ? 1.53
            : 1.28
          : mobile
            ? 0.94
            : wide
              ? T.MathUtils.clamp(1.57 - (0.24 * w) / h, 1.02, 1.21)
              : 1.03),
      r = bodySize(sim.selected, sim.solar);
    const jupiter = sim.selected === "jupiter" && !film;
    // Allow for the minimum drawer height, header and playback bar on short phones.
    const drawerHeight = Math.max(286, h * 0.42);
    const phoneFit =
      mobile && !film && !sim.clean && !collapsed
        ? (0.65 * h) / Math.max(160, h - drawerHeight - 166)
        : 1;
    const fullDistance = deep
      ? (fixed ? (sim.selected === "orion" ? 25 : 24) : 26) *
        Math.max(
          1,
          (h / (w - sidebar)) * (sim.selected === "orion" ? 1.52 : 1.15),
        )
      : focus
        ? r *
          (sim.selected === "saturn"
            ? mobile
              ? 12.6
              : 12.1
            : sim.selected === "uranus"
              ? mobile
                ? 10.4
                : 9.55
              : jupiter
                ? 6.55
                : film
                  ? 8.6
                  : 6.45) *
          Math.max(
            phoneFit,
            (h / (w - sidebar)) *
              (mobile ? 0.85 : sim.selected === "saturn" ? 1.12 : 0.92),
          )
        : d0 * (sim.selected && !film ? 1.29 : 1);
    const end =
      jupiter && sim.storm
        ? r * Math.max(2.7, 1 + (1.46 * h) / w)
        : fullDistance;
    const overviewX = wide
      ? -w * (sim.solar ? 0.13 : 0.159)
      : mobile
        ? 0
        : -w * 0.055;
    const overviewY = h * (mobile ? 0.151 : wide ? 0.087 : 0.075);
    const sx =
        sim.clean || film
          ? 0
          : sim.selected && !mobile
            ? sidebar / 2
            : !sim.selected
              ? overviewX
              : 0,
      sy = sim.clean
        ? 0
        : sim.tour
          ? h * 0.055
          : sim.intro
            ? 0
            : sim.selected && mobile
              ? collapsed
                ? 24
                : drawerHeight / 2 - (jupiter ? 0 : 5)
              : !sim.selected
                ? overviewY
                : 0;
    plane.current.rotation.set(
      sim.variant === 1
        ? -1.27
        : sim.variant === 2
          ? -0.56
          : sim.solar
            ? -1.035
            : -1.08,
      0,
      sim.variant === 1
        ? -0.32
        : mobile &&
            !jupiter &&
            (!focus || sim.intro || sim.selected === "earth")
          ? 0.66
          : sim.solar
            ? 0.245
            : 0.347,
      "ZXY",
    );
    plane.current.updateMatrixWorld();
    a.direction.set(0, 0, 1);
    if (sim.preset === 1) a.direction.applyQuaternion(plane.current.quaternion);
    if (sim.preset === 2)
      a.direction
        .set(0, -1, 0.105)
        .normalize()
        .applyQuaternion(plane.current.quaternion);
    a.direction.multiplyScalar(
      end * (sim.preset === 1 && !focus ? (mobile ? 1.14 : 1.45) : 1),
    );
    if (jupiter && sim.storm) {
      stormNormal(a.direction)
        .applyAxisAngle(a.axis, spin(sim))
        .applyEuler(tilt)
        .applyQuaternion(plane.current.quaternion)
        .multiplyScalar(end);
    } else if (jupiter && sim.restoreGlobe && a.overview.lengthSq() > 0) {
      a.direction.copy(a.overview).multiplyScalar(fullDistance);
    }
    location(sim.selected, sim, a.dest).applyMatrix4(plane.current.matrixWorld);
    const direct =
      a.id === sim.action && a.t === 1 && focus && !film && sim.solar;
    if (a.id !== sim.action) {
      sim.manualSpin = 0;
      a.id = sim.action;
      a.resume = 1;
      const inFlight = a.t < 1;
      a.t = a.id === 0 || film || reduced.matches ? 1 : 0;
      dt = Math.min(dt, 1 / 60);
      a.from.copy(c.target);
      a.offset.copy(cam.position).sub(c.target);
      // Stay outside the disk when resetting from the far side of a body.
      a.turning = !!sim.selected && a.subject === sim.selected;
      a.subject = sim.selected;
      // Store zoom relative to the full disk, so a phone can rotate during inspection.
      if (jupiter && sim.storm && !a.wasStorm) {
        if (!inFlight) a.overview.copy(a.offset).divideScalar(fullDistance);
        else if (!a.overview.lengthSq()) a.overview.set(0, 0, 1);
      }
      a.wasStorm = jupiter && sim.storm;
      if (!jupiter || (!sim.storm && !sim.restoreGlobe))
        a.overview.setScalar(0);
      a.following = jupiter && sim.storm;
      a.lift =
        !a.turning && focus && a.offset.length() < 11
          ? Math.min(10, a.from.distanceTo(a.dest) * 1.15)
          : 0;
      a.bx = a.sx;
      a.by = a.sy;
      if (a.t === 1) {
        cam.position.copy(a.dest);
        cam.position.add(a.direction);
        c.target.copy(a.dest);
        a.sx = sx;
        a.sy = sy;
      }
      a.prev.copy(a.dest);
    } else if (!film && a.lastEnd && end !== a.lastEnd && !a.following) {
      cam.position
        .sub(c.target)
        .multiplyScalar(end / a.lastEnd)
        .add(c.target);
    }
    a.lastEnd = end;
    sim.flight = 0;
    if (a.t < 1) {
      a.t = Math.min(
        1,
        a.t + Math.min(dt, 0.24) / (a.turning ? 0.75 : sim.quick ? 0.42 : 1.32),
      );
      const f = a.t * a.t * (3 - 2 * a.t);
      if (!a.turning && !reduced.matches)
        sim.flight =
          4 * f * (1 - f) * Math.min(1, a.from.distanceTo(a.dest) / 3);
      c.target.lerpVectors(a.from, a.dest, f);
      a.v.copy(a.direction);
      cam.position.lerpVectors(a.offset, a.v, f).add(c.target);
      if (a.turning) {
        a.inverse.setFromUnitVectors(
          a.normal.copy(a.offset).normalize(),
          a.v.normalize(),
        );
        a.inverse.slerp(a.identity, 1 - f);
        cam.position
          .copy(a.normal)
          .applyQuaternion(a.inverse)
          .multiplyScalar(
            T.MathUtils.lerp(a.offset.length(), a.direction.length(), f),
          )
          .add(c.target);
      }
      cam.position.z += a.lift * Math.sin(Math.PI * f);
      a.sx = T.MathUtils.lerp(a.bx, sx, f);
      a.sy = T.MathUtils.lerp(a.by, sy, f);
    } else {
      a.delta.subVectors(a.dest, a.prev);
      c.target.add(a.delta);
      cam.position.add(a.delta);
      if (a.following) cam.position.copy(a.direction).add(c.target);
    }
    a.prev.copy(a.dest);
    if (fixed) {
      sim.zoom = 1;
      sim.yaw = sim.pitch = 0;
      if (a.t === 1) cam.position.copy(a.dest).add(a.direction);
    } else if (sim.zoom !== 1 || sim.yaw || sim.pitch) {
      a.following = false;
      a.t = 1;
      const v = a.v.subVectors(cam.position, c.target).multiplyScalar(sim.zoom);
      v.applyAxisAngle(a.axis, sim.yaw).applyAxisAngle(
        a.right.set(1, 0, 0).applyQuaternion(cam.quaternion),
        sim.pitch,
      );
      cam.position.copy(c.target).add(v);
      sim.zoom = 1;
      sim.yaw = sim.pitch = 0;
    }
    if (a.t === 1) {
      const k = reduced.matches ? 1 : 1 - Math.exp(-dt * 11);
      a.sx += (sx - a.sx) * k;
      a.sy += (sy - a.sy) * k;
    }
    if (a.t < 1 || Math.abs(sx - a.sx) + Math.abs(sy - a.sy) > 0.05)
      invalidate();
    if (sim.intro) {
      const t = sim.introTime;
      if (sim.solar) {
        const rise = T.MathUtils.smoothstep(t, 0.64, 3.05),
          pull = T.MathUtils.smoothstep(t, 2.7, 5.3);
        c.target.copy(a.dest).multiplyScalar(1 - pull);
        const distance = (0.51 + 2.68 * rise) * Math.pow(d0 / 2.7, pull);
        cam.position.copy(c.target);
        cam.position.z += distance;
        const radius =
          r /
          (2 *
            Math.tan((cam.fov * Math.PI) / 360) *
            Math.sqrt(distance * distance - r * r));
        a.sy = h * (0.13 - radius) * (1 - rise);
        const light = document.getElementById("dawn");
        if (light) {
          light.style.top = h * 0.5 - a.sy - h * radius * 0.995 + "px";
          light.style.opacity = String(
            T.MathUtils.smoothstep(t, 0.04, 0.8) *
              (1 - T.MathUtils.smoothstep(t, 0.8, 1.94)),
          );
        }
      } else {
        const k = T.MathUtils.smoothstep(t, 5.3, 8);
        c.target.set(0, 0, 0);
        cam.position.set(0, 0, d0 * (0.58 + 0.42 * k));
        a.sx = overviewX * k;
        a.sy = overviewY * k;
      }
    } else if (sim.tour && !fixed && !sim.holdCamera) {
      c.target.copy(a.dest);
      const f = shot / chapterSeconds;
      const d = end * (reduced.matches ? 1 : 1.02 - f * 0.16);
      const angle = reduced.matches ? 0 : (f - 0.5) * 0.52;
      a.v.set(Math.sin(angle) * d, 0, Math.cos(angle) * d);
      if (a.resume < 1) {
        a.resume = Math.min(1, a.resume + dt / 0.72);
        const k = T.MathUtils.smoothstep(a.resume, 0, 1);
        a.inverse.setFromUnitVectors(
          a.direction.copy(a.offset).normalize(),
          a.normal.copy(a.v).normalize(),
        );
        a.inverse.slerp(a.identity, 1 - k);
        a.v
          .copy(a.direction)
          .applyQuaternion(a.inverse)
          .multiplyScalar(T.MathUtils.lerp(a.offset.length(), d, k));
      }
      cam.position.copy(a.v).add(c.target);
    } else if (sim.tour && !fixed) {
      a.offset.subVectors(cam.position, c.target);
      a.resume = reduced.matches ? 1 : 0;
    }
    c.minDistance = deep ? 12 : focus ? r * 2.1 : 1.2;
    cam.setViewOffset(w, h, a.sx, a.sy, w, h);
    c.update();
    // Dragging turns the surface as well as orbiting the observer. A crater
    // therefore changes its angle to the Sun even with the clock paused.
    const azimuth = c.getAzimuthalAngle();
    if (direct && !jupiter && sim.selected !== "sun") {
      const delta = azimuth - a.lastAzimuth;
      sim.manualSpin -= 0.36 * Math.atan2(Math.sin(delta), Math.cos(delta));
    }
    a.lastAzimuth = azimuth;
    // Light vectors, projected labels and the renderer need the same camera pose.
    cam.updateMatrixWorld();
    const dist = cam.position.distanceTo(c.target);
    const read = document.getElementById("dist");
    const reading =
      deep || focus
        ? (end / dist).toFixed(2) + " ×"
        : sim.solar
          ? (d0 / dist).toFixed(2) + " ×"
          : (dist * 0.5).toFixed(2) + " 万光年";
    if (read && read.textContent !== reading) read.textContent = reading;
    sim.fade = focus ? T.MathUtils.smoothstep(dist, 1, 16) * 0.88 + 0.12 : 1;
  }, -0.5);
  return (
    <>
      <OrbitControls
        ref={ctrl}
        enabled={!sim.intro && !fixedView(sim.selected)}
        enablePan={false}
        enableDamping={!reduced.matches && !fixedView(sim.selected)}
        dampingFactor={0.12}
        maxDistance={Math.max(68, home(w, h) * 1.8)}
        rotateSpeed={sim.solar && sim.selected ? 0.74 : 0.52}
        onStart={() => {
          track.following = false;
          track.t = 1;
          if (sim.tour && !sim.holdCamera) {
            sim.holdCamera = true;
            sim.playing = false;
            refresh();
          }
        }}
      />
      <Space sim={sim} />
      {special(sim.selected) && <DeepSky id={sim.selected} sim={sim} />}
      <group ref={plane}>
        {!special(sim.selected) && (
          <>
            {!sim.solar && <Galaxy sim={sim} />}
            {sim.solar && !sim.selected && <Belt sim={sim} />}
            {!sim.clean &&
              !sim.tour &&
              !sim.intro &&
              !sim.selected &&
              (sim.solar ? sim.solarOrbits : sim.orbits) && (
                <Orbits sim={sim} />
              )}
            {!sim.clean &&
              !sim.tour &&
              !sim.intro &&
              !sim.selected &&
              sim.solar &&
              sim.solarOrbits && <MoonOrbit sim={sim} />}
            {!sim.variant &&
              Object.keys(active)
                .filter(
                  (id) =>
                    sim.intro ||
                    !sim.solar ||
                    !sim.selected ||
                    sim.selected === id,
                )
                .map((id) => (
                  <Suspense key={id} fallback={null}>
                    <Globe sim={sim} id={id} select={select} />
                  </Suspense>
                ))}
          </>
        )}
      </group>
      {sim.bloom && !sim.low && <Bloom />}
    </>
  );
}
export default function Scene({
  sim,
  select,
  advance,
  refresh,
  collapsed,
}: Props) {
  const [hidden, setHidden] = useState(document.hidden);
  useEffect(() => {
    const update = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return (
    <Canvas
      aria-label={
        fixedView(sim.selected)
          ? "深空动态演示，固定视角。"
          : "三维星空。拖动旋转，滚轮缩放，通过天体图鉴选择观测对象。"
      }
      frameloop={
        hidden ? "never" : sim.playing || sim.intro ? "always" : "demand"
      }
      dpr={[1, [1, 1.25, 1.6, 2][sim.quality]]}
      camera={{
        fov: 26,
        position: [0, 0, home(innerWidth, innerHeight)],
        near: 0.008,
        far: 430,
      }}
      gl={{ antialias: true, alpha: false, toneMapping: T.NoToneMapping }}
      fallback={<p>请使用支持 WebGL 2 的浏览器，并开启硬件加速。</p>}
    >
      <Suspense fallback={null}>
        <Universe
          collapsed={collapsed}
          sim={sim}
          advance={advance}
          refresh={refresh}
          select={select}
        />
      </Suspense>
    </Canvas>
  );
}
