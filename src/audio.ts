// All clips are decoded only after the listener opts in. One continuous score
// gives camera flights a stable timeline while each destination changes its mix.
type Clip = "cosmos" | "fly" | "tap";
const files: Record<Clip, string> = {
  cosmos: "/assets/audio/cosmos.mp3",
  fly: "/assets/audio/flight.mp3",
  tap: "/assets/audio/tap.mp3",
};
const cache = new Map<Clip, Promise<AudioBuffer>>();
let engine: ReturnType<typeof createEngine> | undefined;
let enabled = false;
let scene = "mw";

function createEngine() {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.Q.value = -2;
  const bass = ctx.createBiquadFilter();
  bass.type = "lowshelf";
  bass.frequency.value = 200;
  const music = ctx.createGain();
  music.gain.value = 0;
  tone.connect(bass).connect(music).connect(master);
  let playing = false;
  let pauseTimer: number | undefined;
  let generation = 0;
  const recent = { tap: -1, fly: -1 };
  function read(clip: Clip) {
    const cached = cache.get(clip);
    if (cached) return cached;
    const job = fetch(files[clip]).then(async (res) => {
      if (!res.ok) throw new Error("Audio unavailable");
      return ctx.decodeAudioData(await res.arrayBuffer());
    });
    cache.set(clip, job);
    job.catch(() => cache.delete(clip));
    return job;
  }
  function updateMix() {
    const gravity = ["blackhole", "neutron", "pulsar"].includes(scene);
    const hot = ["sun", "betel", "proxima"].includes(scene);
    const bright = ["earth", "moon", "orion", "crab"].includes(scene);
    // Ramp the tone and level together rather than restarting for each object.
    const now = ctx.currentTime;
    tone.frequency.setTargetAtTime(
      gravity ? 850 : hot ? 3200 : bright ? 16700 : 9450,
      now,
      0.46,
    );
    bass.gain.setTargetAtTime(
      gravity ? 5 : hot ? 2.5 : bright ? -3 : 0,
      now,
      0.55,
    );
    music.gain.setTargetAtTime(
      gravity ? 0.36 : bright ? 0.52 : 0.46,
      now,
      0.45,
    );
  }
  function suspend() {
    window.clearTimeout(pauseTimer);
    generation++;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(0, ctx.currentTime);
    void ctx.suspend().catch(() => {});
  }
  function start() {
    window.clearTimeout(pauseTimer);
    if (document.hidden) return;
    void ctx.resume().catch(() => {});
    updateMix();
    master.gain.setTargetAtTime(0.85, ctx.currentTime, 0.3);
    if (playing) return;
    void read("cosmos")
      .then((buffer) => {
        if (playing || !enabled || document.hidden) return;
        const track = ctx.createBufferSource();
        track.buffer = buffer;
        track.loop = true;
        track.connect(tone);
        music.gain.setValueAtTime(0, ctx.currentTime);
        updateMix();
        track.start();
        playing = true;
      })
      .catch(() => {});
    for (const clip of ["fly", "tap"] as const) void read(clip).catch(() => {});
  }
  function stop() {
    window.clearTimeout(pauseTimer);
    generation++;
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.035);
    pauseTimer = window.setTimeout(suspend, 200);
  }
  function play(clip: "fly" | "tap") {
    const now = ctx.currentTime;
    const until = generation;
    if (now - recent[clip] < (clip === "fly" ? 0.54 : 0.075)) return;
    recent[clip] = now;
    void read(clip)
      .then((buffer) => {
        if (
          generation !== until ||
          !enabled ||
          document.hidden ||
          ctx.currentTime - now > 0.16
        )
          return;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const level = ctx.createGain();
        level.gain.value = clip === "fly" ? 0.48 : 0.26;
        source.connect(level).connect(master);
        source.onended = () => {
          source.disconnect();
          level.disconnect();
        };
        source.start();
      })
      .catch(() => {});
  }
  function visibility() {
    if (document.hidden) suspend();
    else if (enabled) start();
  }
  document.addEventListener("visibilitychange", visibility);
  return {
    start,
    stop,
    play,
    updateMix,
    dispose() {
      document.removeEventListener("visibilitychange", visibility);
      window.clearTimeout(pauseTimer);
      void ctx.close().catch(() => {});
    },
  };
}
export function ambient(on: boolean) {
  enabled = on;
  if (!on) return engine?.stop();
  if (!window.AudioContext) return;
  engine ??= createEngine();
  engine.start();
}
export function soundScene(id: string) {
  scene = id || "mw";
  engine?.updateMix();
}
export function cue(kind: "tap" | "click" | "fly") {
  if (enabled && !document.hidden)
    engine?.play(kind === "click" ? "tap" : kind);
}
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    enabled = false;
    engine?.dispose();
  });
