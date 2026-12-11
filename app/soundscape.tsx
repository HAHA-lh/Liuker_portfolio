"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

const BGM_STORAGE_KEY = "liuker-soundscape";
const FOLEY_STORAGE_KEY = "liuker-foley-preset";
const VOL_STORAGE_KEY = "liuker-bgm-volume";
const BGM_SRC = "/media/audio/darkroom-resonance-loop.m4a";
const DEFAULT_BGM_VOLUME = 0.075; // Whisper-quiet classical darkroom ambiance (~7.5%)
const MAX_BGM_VOLUME = 0.24;

export type FoleyPresetId =
  | "feltNotes"
  | "tourbillon"
  | "tapeScrub"
  | "lensGlass"
  | "brassGear"
  | "pizzicato"
  | "off";

export type ActiveFoleyPresetId = Exclude<FoleyPresetId, "off">;

export const FOLEY_PRESETS: ReadonlyArray<{
  id: ActiveFoleyPresetId;
  code: string;
  zh: string;
  en: string;
  noteZh: string;
  noteEn: string;
}> = [
  {
    id: "feltNotes",
    code: "01",
    zh: "暗房毛毡琴键",
    en: "Felt Piano Notes",
    noteZh: "D小调五声音阶，与背景钢琴和声共鸣",
    noteEn: "D-minor felt whispers tuned to the score",
  },
  {
    id: "tourbillon",
    code: "02",
    zh: "瑞士陀飞轮双拍",
    en: "Swiss Tourbillon",
    noteZh: "古董怀表不对称滴嗒金属擒纵",
    noteEn: "Asymmetric watch escapement tick-tock",
  },
  {
    id: "tapeScrub",
    code: "03",
    zh: "剪辑台模拟磁头",
    en: "Reel Tape Scrub",
    noteZh: "后期手摇磁带温润低频丝绒拂动",
    noteEn: "Warm analog film-desk magnetic brush",
  },
  {
    id: "lensGlass",
    code: "04",
    zh: "镜头晶体微叩",
    en: "Optical Glass Tap",
    noteZh: "冷冽光学玻璃轻叩与空气泛音",
    noteEn: "Crisp gallery crystal tap with airy decay",
  },
  {
    id: "brassGear",
    code: "05",
    zh: "黄铜打字机滚筒",
    en: "Brass Platen Gear",
    noteZh: "复古剧本打字机黄铜棘轮颗粒回弹",
    noteEn: "Vintage brass ratchet detent click",
  },
  {
    id: "pizzicato",
    code: "06",
    zh: "大提琴轻拨弦",
    en: "Pizzicato Cello",
    noteZh: "D小调物理弦振动木质弱音指拨",
    noteEn: "D-minor physical wood-string pluck",
  },
];

const VALID_PRESETS = new Set<FoleyPresetId>([
  "feltNotes",
  "tourbillon",
  "tapeScrub",
  "lensGlass",
  "brassGear",
  "pizzicato",
  "off",
]);

type SoundscapeContextValue = {
  /** Whether the classical background score is currently enabled. */
  enabled: boolean;
  /** Whether BGM/foley is temporarily ducked by active audible video or hidden tab. */
  ducked: boolean;
  /** Current BGM volume (0.01 - 0.24). */
  bgmVolume: number;
  /** Current scroll foley preset ("off" disables scroll foley while keeping BGM independent). */
  foleyPreset: FoleyPresetId;
  toggle: () => void;
  setEnabled: (next: boolean) => void;
  setBgmVolume: (next: number) => void;
  setFoleyPreset: (preset: FoleyPresetId) => void;
  previewFoley: (preset: ActiveFoleyPresetId) => void;
  /** Feed timeline scroll delta (in seconds) + instantaneous velocity for active foley preset. */
  notifyFilmAdvance: (deltaSeconds: number, velocity: number) => void;
  /** Register an active audio-bearing overlay (e.g. Showreel dialog) so BGM ducks smoothly. */
  setMediaDuck: (key: string, active: boolean) => void;
};

const SoundscapeContext = createContext<SoundscapeContextValue>({
  enabled: false,
  ducked: false,
  bgmVolume: DEFAULT_BGM_VOLUME,
  foleyPreset: "feltNotes",
  toggle: () => {},
  setEnabled: () => {},
  setBgmVolume: () => {},
  setFoleyPreset: () => {},
  previewFoley: () => {},
  notifyFilmAdvance: () => {},
  setMediaDuck: () => {},
});

// D minor pentatonic / cinematic notes tuned to Darkroom Resonance
const D_MINOR_NOTES = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 659.25, 698.46];
const CELLO_NOTES = [146.83, 174.61, 196.0, 220.0, 261.63, 293.66];
const GLASS_NOTES = [1174.66, 1318.51, 1567.98, 1760.0];

class SignatureFoleySynth {
  private ctx: AudioContext | null = null;
  private shortNoise: AudioBuffer | null = null;
  private pluckCache = new Map<string, AudioBuffer>();
  private accumDistance = 0;
  private lastTickAt = 0;
  private stepIndex = 0;
  private scaleCursor = 0;

  private ensureContext(allowCreate = true): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      if (!allowCreate) return null;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => undefined);
    }
    if (!this.shortNoise) {
      const len = Math.max(64, Math.floor(this.ctx.sampleRate * 0.025));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.exp((-i / len) * 5.2);
      }
      this.shortNoise = buf;
    }
    return this.ctx;
  }

  private getPluckBuffer(ctx: AudioContext, freq: number): AudioBuffer {
    const key = `${ctx.sampleRate}:${freq.toFixed(2)}`;
    const cached = this.pluckCache.get(key);
    if (cached) return cached;

    const sr = ctx.sampleRate;
    const total = Math.floor(sr * 0.32);
    const period = Math.max(8, Math.round(sr / freq));
    const buf = ctx.createBuffer(1, total, sr);
    const out = buf.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < period; i += 1) {
      const raw = (Math.random() * 2 - 1) * 0.85;
      prev = prev * 0.72 + raw * 0.28;
      out[i] = prev;
    }
    for (let i = period; i < total; i += 1) {
      out[i] = 0.986 * 0.5 * (out[i - period] + out[i - period + 1]);
    }
    this.pluckCache.set(key, buf);
    return buf;
  }

  unlock() {
    this.ensureContext(true);
  }

  playOne(preset: ActiveFoleyPresetId, dir = 1, gainScale = 0.9) {
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    if (ctx.state === "suspended") {
      ctx
        .resume()
        .then(() => {
          this.stepIndex += dir >= 0 ? 1 : -1;
          this.synthesize(ctx, preset, dir, gainScale);
        })
        .catch(() => undefined);
      return;
    }
    this.stepIndex += dir >= 0 ? 1 : -1;
    this.synthesize(ctx, preset, dir, gainScale);
  }

  private synthesize(ctx: AudioContext, preset: ActiveFoleyPresetId, dir: number, gainScale: number) {
    const now = ctx.currentTime;
    const g = Math.max(0.25, Math.min(1.25, gainScale));
    const even = Math.abs(this.stepIndex) % 2 === 0;

    if (preset === "feltNotes") {
      this.scaleCursor = (this.scaleCursor + (dir >= 0 ? 1 : -1) + D_MINOR_NOTES.length) % D_MINOR_NOTES.length;
      const freq = D_MINOR_NOTES[this.scaleCursor];

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1150, now);
      lp.frequency.exponentialRampToValueAtTime(420, now + 0.28);

      const mainGain = ctx.createGain();
      mainGain.gain.setValueAtTime(0.0001, now);
      mainGain.gain.linearRampToValueAtTime(0.075 * g, now + 0.006);
      mainGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

      [1, 2].forEach((mult, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq * mult, now);
        const og = ctx.createGain();
        og.gain.value = idx === 0 ? 1.0 : 0.24;
        osc.connect(og);
        og.connect(lp);
        osc.start(now);
        osc.stop(now + 0.36);
      });

      if (this.shortNoise) {
        const hammer = ctx.createBufferSource();
        hammer.buffer = this.shortNoise;
        const hlp = ctx.createBiquadFilter();
        hlp.type = "lowpass";
        hlp.frequency.value = 380;
        const hg = ctx.createGain();
        hg.gain.setValueAtTime(0.045 * g, now);
        hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.015);
        hammer.connect(hlp);
        hlp.connect(hg);
        hg.connect(ctx.destination);
        hammer.start(now);
      }

      lp.connect(mainGain);
      mainGain.connect(ctx.destination);
      return;
    }

    if (preset === "tourbillon") {
      const base = even ? 3250 : 2820;
      const ring = even ? 5600 : 4850;
      const amp = (even ? 1.0 : 0.78) * g;

      if (this.shortNoise) {
        const n = ctx.createBufferSource();
        n.buffer = this.shortNoise;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(base, now);
        bp.Q.setValueAtTime(9.5, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.linearRampToValueAtTime(0.115 * amp, now + 0.0005);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.006);
        n.connect(bp);
        bp.connect(ng);
        ng.connect(ctx.destination);
        n.start(now);
      }

      const bell = ctx.createOscillator();
      bell.type = "sine";
      bell.frequency.setValueAtTime(ring, now);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, now);
      bg.gain.linearRampToValueAtTime(0.016 * amp, now + 0.0006);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
      bell.connect(bg);
      bg.connect(ctx.destination);
      bell.start(now);
      bell.stop(now + 0.025);

      const t2 = now + 0.0065;
      const reb = ctx.createOscillator();
      reb.type = "sine";
      reb.frequency.setValueAtTime(even ? 1960 : 1720, t2);
      const rg = ctx.createGain();
      rg.gain.setValueAtTime(0.0001, t2);
      rg.gain.linearRampToValueAtTime(0.02 * amp, t2 + 0.0006);
      rg.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.009);
      reb.connect(rg);
      rg.connect(ctx.destination);
      reb.start(t2);
      reb.stop(t2 + 0.011);
      return;
    }

    if (preset === "tapeScrub") {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      const fStart = dir >= 0 ? 150 : 210;
      const fEnd = dir >= 0 ? 92 : 138;
      osc.frequency.setValueAtTime(fStart, now);
      osc.frequency.exponentialRampToValueAtTime(fEnd, now + 0.042);

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(520, now);
      lp.frequency.exponentialRampToValueAtTime(180, now + 0.045);

      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, now);
      og.gain.linearRampToValueAtTime(0.1 * g, now + 0.008);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);
      osc.connect(lp);
      lp.connect(og);
      og.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.058);

      if (this.shortNoise) {
        const air = ctx.createBufferSource();
        air.buffer = this.shortNoise;
        const abp = ctx.createBiquadFilter();
        abp.type = "bandpass";
        abp.frequency.setValueAtTime(dir >= 0 ? 640 : 820, now);
        abp.Q.setValueAtTime(1.4, now);
        const ag = ctx.createGain();
        ag.gain.setValueAtTime(0.0001, now);
        ag.gain.linearRampToValueAtTime(0.068 * g, now + 0.005);
        ag.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
        air.connect(abp);
        abp.connect(ag);
        ag.connect(ctx.destination);
        air.start(now);
      }
      return;
    }

    if (preset === "lensGlass") {
      const baseF = GLASS_NOTES[Math.abs(this.stepIndex) % GLASS_NOTES.length] * (dir >= 0 ? 1 : 1.06);
      [1, 2.756].forEach((ratio, idx) => {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(baseF * ratio, now);
        const og = ctx.createGain();
        const peak = (idx === 0 ? 0.048 : 0.014) * g;
        const dur = idx === 0 ? 0.14 : 0.055;
        og.gain.setValueAtTime(0.0001, now);
        og.gain.linearRampToValueAtTime(peak, now + 0.0012);
        og.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(og);
        og.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.01);
      });
      return;
    }

    if (preset === "brassGear") {
      const jit = 0.94 + Math.random() * 0.12;
      const p = (dir >= 0 ? 1.0 : 1.1) * jit;

      if (this.shortNoise) {
        const tooth = ctx.createBufferSource();
        tooth.buffer = this.shortNoise;
        const tbp = ctx.createBiquadFilter();
        tbp.type = "bandpass";
        tbp.frequency.setValueAtTime(2280 * p, now);
        tbp.Q.setValueAtTime(4.8, now);
        const tg = ctx.createGain();
        tg.gain.setValueAtTime(0.0001, now);
        tg.gain.linearRampToValueAtTime(0.125 * g, now + 0.0009);
        tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.0085);
        tooth.connect(tbp);
        tbp.connect(tg);
        tg.connect(ctx.destination);
        tooth.start(now);
      }

      const brass = ctx.createOscillator();
      brass.type = "triangle";
      brass.frequency.setValueAtTime(920 * p, now + 0.001);
      brass.frequency.exponentialRampToValueAtTime(540 * p, now + 0.012);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, now + 0.001);
      bg.gain.linearRampToValueAtTime(0.048 * g, now + 0.002);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.016);
      brass.connect(bg);
      bg.connect(ctx.destination);
      brass.start(now + 0.001);
      brass.stop(now + 0.018);

      const mass = ctx.createOscillator();
      mass.type = "sine";
      mass.frequency.setValueAtTime(255 * p, now);
      mass.frequency.exponentialRampToValueAtTime(95 * p, now + 0.014);
      const mg = ctx.createGain();
      mg.gain.setValueAtTime(0.0001, now);
      mg.gain.linearRampToValueAtTime(0.072 * g, now + 0.0015);
      mg.gain.exponentialRampToValueAtTime(0.0001, now + 0.016);
      mass.connect(mg);
      mg.connect(ctx.destination);
      mass.start(now);
      mass.stop(now + 0.018);
      return;
    }

    // 06: Karplus-Strong physical pizzicato cello pluck in D minor
    this.scaleCursor = (this.scaleCursor + (dir >= 0 ? 1 : -1) + CELLO_NOTES.length) % CELLO_NOTES.length;
    const noteFreq = CELLO_NOTES[this.scaleCursor];
    const pluckSrc = ctx.createBufferSource();
    pluckSrc.buffer = this.getPluckBuffer(ctx, noteFreq);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(980, now);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.19 * g, now);
    pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    pluckSrc.connect(lp);
    lp.connect(pg);
    pg.connect(ctx.destination);
    pluckSrc.start(now);
  }

  advance(preset: FoleyPresetId, deltaSeconds: number, velocity: number) {
    if (preset === "off") return;
    const absDelta = Math.abs(deltaSeconds);
    if (absDelta < 0.0004) return;

    const ctx = this.ensureContext(true);
    if (!ctx || ctx.state !== "running") return;

    this.accumDistance += absDelta;
    // Musical presets breathe with slightly wider spacing than mechanical gears
    const isMelodic = preset === "feltNotes" || preset === "pizzicato" || preset === "lensGlass";
    const stepSize = isMelodic ? 0.145 : 0.105;
    const minIntervalMs = isMelodic ? 78 : 54;
    const nowMs = performance.now();

    if (this.accumDistance >= stepSize && nowMs - this.lastTickAt >= minIntervalMs) {
      this.accumDistance = this.accumDistance % stepSize;
      this.lastTickAt = nowMs;
      const speedSoftener = velocity > 9 ? 0.72 : 1.0;
      const gainScale = Math.min(0.95, (0.68 + Math.min(velocity, 8) * 0.03) * speedSoftener);
      this.stepIndex += deltaSeconds >= 0 ? 1 : -1;
      this.synthesize(ctx, preset, deltaSeconds >= 0 ? 1 : -1, gainScale);
    }
  }

  silence() {
    this.accumDistance = 0;
  }

  dispose() {
    this.silence();
    this.pluckCache.clear();
    if (this.ctx) {
      this.ctx.close().catch(() => undefined);
      this.ctx = null;
      this.shortNoise = null;
    }
  }
}

export function SoundscapeProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabledState] = useState(false);
  const [ducked, setDucked] = useState(false);
  const [bgmVolume, setBgmVolumeState] = useState(DEFAULT_BGM_VOLUME);
  const [foleyPreset, setFoleyPresetState] = useState<FoleyPresetId>("feltNotes");

  const enabledRef = useRef(false);
  const bgmVolumeRef = useRef(DEFAULT_BGM_VOLUME);
  const foleyPresetRef = useRef<FoleyPresetId>("feltNotes");
  const duckKeysRef = useRef<Set<string>>(new Set());
  const playingAudibleVideosRef = useRef<Set<HTMLVideoElement>>(new Set());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const synthRef = useRef<SignatureFoleySynth | null>(null);
  const fadeFrameRef = useRef<number>(0);
  const restoreTimerRef = useRef<number | null>(null);
  const lastTimelineFoleyAtRef = useRef<number>(0);

  const getSynth = useCallback(() => {
    if (!synthRef.current) synthRef.current = new SignatureFoleySynth();
    return synthRef.current;
  }, []);

  const ensureAudio = useCallback(() => {
    if (typeof window === "undefined") return null;
    if (!audioRef.current) {
      const audio = new Audio();
      audio.loop = true;
      audio.preload = "none";
      audio.volume = 0;
      audioRef.current = audio;
    }
    if (!audioRef.current.getAttribute("src")) {
      audioRef.current.src = BGM_SRC;
    }
    return audioRef.current;
  }, []);

  const fadeVolume = useCallback((target: number, durationMs: number, pauseAtZero = false) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (fadeFrameRef.current) cancelAnimationFrame(fadeFrameRef.current);

    const startVol = audio.volume;
    const startAt = performance.now();

    const step = (now: number) => {
      const progress = durationMs <= 0 ? 1 : Math.min(1, (now - startAt) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 2);
      audio.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * eased));
      if (progress < 1) {
        fadeFrameRef.current = requestAnimationFrame(step);
      } else {
        fadeFrameRef.current = 0;
        if (pauseAtZero && target <= 0.001) {
          audio.pause();
        }
      }
    };

    fadeFrameRef.current = requestAnimationFrame(step);
  }, []);

  const syncBgmPlayback = useCallback(() => {
    const isDucked =
      duckKeysRef.current.size > 0 ||
      playingAudibleVideosRef.current.size > 0 ||
      (typeof document !== "undefined" && document.hidden);
    setDucked(isDucked);

    if (restoreTimerRef.current !== null) {
      window.clearTimeout(restoreTimerRef.current);
      restoreTimerRef.current = null;
    }

    if (!enabledRef.current) {
      if (audioRef.current && !audioRef.current.paused) {
        fadeVolume(0, 420, true);
      }
      return;
    }

    if (isDucked) {
      if (audioRef.current && !audioRef.current.paused) {
        fadeVolume(0, 320, true);
      }
      synthRef.current?.silence();
      return;
    }

    const audio = ensureAudio();
    if (!audio) return;
    const resume = () => {
      if (!enabledRef.current) return;
      audio
        .play()
        .then(() => {
          fadeVolume(bgmVolumeRef.current, 1000, false);
        })
        .catch(() => {
          enabledRef.current = false;
          setEnabledState(false);
        });
    };

    if (audio.paused && audio.currentTime > 0) {
      restoreTimerRef.current = window.setTimeout(resume, 360);
    } else {
      resume();
    }
  }, [ensureAudio, fadeVolume]);

  const setEnabled = useCallback(
    (next: boolean) => {
      enabledRef.current = next;
      setEnabledState(next);
      try {
        window.localStorage.setItem(BGM_STORAGE_KEY, next ? "on" : "off");
      } catch {
        // Ignore private browsing storage restriction
      }
      syncBgmPlayback();
    },
    [syncBgmPlayback],
  );

  const toggle = useCallback(() => {
    setEnabled(!enabledRef.current);
  }, [setEnabled]);

  const setBgmVolume = useCallback((next: number) => {
    const clamped = Math.max(0.015, Math.min(MAX_BGM_VOLUME, next));
    bgmVolumeRef.current = clamped;
    setBgmVolumeState(clamped);
    try {
      window.localStorage.setItem(VOL_STORAGE_KEY, clamped.toFixed(3));
    } catch {
      // Ignore storage error
    }
    if (audioRef.current && !audioRef.current.paused && enabledRef.current) {
      if (fadeFrameRef.current) {
        cancelAnimationFrame(fadeFrameRef.current);
        fadeFrameRef.current = 0;
      }
      audioRef.current.volume = clamped;
    }
  }, []);

  const previewFoley = useCallback(
    (preset: ActiveFoleyPresetId) => {
      getSynth().playOne(preset, 1, 0.9);
    },
    [getSynth],
  );

  const setFoleyPreset = useCallback(
    (preset: FoleyPresetId) => {
      foleyPresetRef.current = preset;
      setFoleyPresetState(preset);
      try {
        window.localStorage.setItem(FOLEY_STORAGE_KEY, preset);
      } catch {
        // Ignore storage error
      }
      if (preset !== "off") {
        getSynth().playOne(preset, 1, 0.9);
      } else {
        synthRef.current?.silence();
      }
    },
    [getSynth],
  );

  const notifyFilmAdvance = useCallback(
    (deltaSeconds: number, velocity: number) => {
      if (foleyPresetRef.current === "off") return;
      if (duckKeysRef.current.size > 0 || playingAudibleVideosRef.current.size > 0) return;
      if (typeof document !== "undefined" && document.hidden) return;
      if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      lastTimelineFoleyAtRef.current = performance.now();
      getSynth().advance(foleyPresetRef.current, deltaSeconds, velocity);
    },
    [getSynth],
  );

  const setMediaDuck = useCallback(
    (key: string, active: boolean) => {
      const had = duckKeysRef.current.has(key);
      if (active && !had) {
        duckKeysRef.current.add(key);
        syncBgmPlayback();
      } else if (!active && had) {
        duckKeysRef.current.delete(key);
        syncBgmPlayback();
      }
    },
    [syncBgmPlayback],
  );

  // Restore saved foley preset and volume preference on mount (without breaking SSR hydration)
  useEffect(() => {
    try {
      const savedPreset = window.localStorage.getItem(FOLEY_STORAGE_KEY) as FoleyPresetId | null;
      if (savedPreset && VALID_PRESETS.has(savedPreset) && savedPreset !== foleyPresetRef.current) {
        foleyPresetRef.current = savedPreset;
        // Defer state sync to microtask to avoid sync setState-in-effect warnings
        queueMicrotask(() => setFoleyPresetState(savedPreset));
      }
      const savedVol = Number(window.localStorage.getItem(VOL_STORAGE_KEY));
      if (Number.isFinite(savedVol) && savedVol >= 0.015 && savedVol <= MAX_BGM_VOLUME) {
        bgmVolumeRef.current = savedVol;
        queueMicrotask(() => setBgmVolumeState(savedVol));
      }
    } catch {
      // Ignore storage read error
    }
  }, []);

  // Automatically duck BGM & foley whenever any unmuted <video> plays anywhere on the site (and on tab hide)
  useEffect(() => {
    const onPlay = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLVideoElement)) return;
      if (target.muted || target.volume === 0) return;
      playingAudibleVideosRef.current.add(target);
      syncBgmPlayback();
    };

    const onStop = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLVideoElement)) return;
      if (playingAudibleVideosRef.current.delete(target)) {
        syncBgmPlayback();
      }
    };

    const onVolumeChange = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLVideoElement)) return;
      if (target.paused) return;
      if (target.muted || target.volume === 0) {
        if (playingAudibleVideosRef.current.delete(target)) syncBgmPlayback();
      } else if (!playingAudibleVideosRef.current.has(target)) {
        playingAudibleVideosRef.current.add(target);
        syncBgmPlayback();
      }
    };

    const onVisibility = () => syncBgmPlayback();

    document.addEventListener("play", onPlay, true);
    document.addEventListener("pause", onStop, true);
    document.addEventListener("ended", onStop, true);
    document.addEventListener("volumechange", onVolumeChange, true);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      document.removeEventListener("play", onPlay, true);
      document.removeEventListener("pause", onStop, true);
      document.removeEventListener("ended", onStop, true);
      document.removeEventListener("volumechange", onVolumeChange, true);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [syncBgmPlayback]);

  // Always-on scroll foley: unlock AudioContext silently on first gesture and drive foley on subpage scrolls too.
  useEffect(() => {
    const unlockFoley = () => {
      getSynth().unlock();
    };

    let lastY = window.scrollY;
    let lastScrollAt = performance.now();
    const onGlobalScroll = () => {
      const now = performance.now();
      const nextY = window.scrollY;
      const signedDy = nextY - lastY;
      const dy = Math.abs(signedDy);
      const dt = Math.max(0.016, (now - lastScrollAt) / 1000);
      lastY = nextY;
      lastScrollAt = now;

      if (foleyPresetRef.current === "off") return;
      if (now - lastTimelineFoleyAtRef.current < 90) return;
      if (dy < 1) return;
      if (duckKeysRef.current.size > 0 || playingAudibleVideosRef.current.size > 0) return;
      if (document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const equivalentDelta = (signedDy / 72) * 0.105;
      const equivalentVelocity = Math.min(12, Math.abs(equivalentDelta) / dt);
      getSynth().advance(foleyPresetRef.current, equivalentDelta, equivalentVelocity);
    };

    window.addEventListener("pointerdown", unlockFoley, { capture: true, passive: true });
    window.addEventListener("keydown", unlockFoley, { capture: true, passive: true });
    window.addEventListener("touchstart", unlockFoley, { capture: true, passive: true });
    window.addEventListener("wheel", unlockFoley, { capture: true, passive: true });
    window.addEventListener("scroll", onGlobalScroll, { passive: true });

    return () => {
      window.removeEventListener("pointerdown", unlockFoley, true);
      window.removeEventListener("keydown", unlockFoley, true);
      window.removeEventListener("touchstart", unlockFoley, true);
      window.removeEventListener("wheel", unlockFoley, true);
      window.removeEventListener("scroll", onGlobalScroll);
    };
  }, [getSynth]);

  // If user previously enabled background score in a prior session, gently unlock on first pointer/key gesture
  useEffect(() => {
    let remembered = false;
    try {
      remembered = window.localStorage.getItem(BGM_STORAGE_KEY) === "on";
    } catch {
      remembered = false;
    }
    if (!remembered) return;

    const unlock = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-sound-deck]")) return;
      if (!enabledRef.current) {
        enabledRef.current = true;
        setEnabledState(true);
        syncBgmPlayback();
      }
      cleanup();
    };

    const cleanup = () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
    };

    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);
    return cleanup;
  }, [syncBgmPlayback]);

  useEffect(() => {
    return () => {
      if (fadeFrameRef.current) cancelAnimationFrame(fadeFrameRef.current);
      if (restoreTimerRef.current !== null) window.clearTimeout(restoreTimerRef.current);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute("src");
        audioRef.current.load();
        audioRef.current = null;
      }
      synthRef.current?.dispose();
      synthRef.current = null;
    };
  }, []);

  const value = useMemo<SoundscapeContextValue>(
    () => ({
      enabled,
      ducked,
      bgmVolume,
      foleyPreset,
      toggle,
      setEnabled,
      setBgmVolume,
      setFoleyPreset,
      previewFoley,
      notifyFilmAdvance,
      setMediaDuck,
    }),
    [
      bgmVolume,
      ducked,
      enabled,
      foleyPreset,
      notifyFilmAdvance,
      previewFoley,
      setBgmVolume,
      setEnabled,
      setFoleyPreset,
      setMediaDuck,
      toggle,
    ],
  );

  return <SoundscapeContext.Provider value={value}>{children}</SoundscapeContext.Provider>;
}

export function useSoundscape() {
  return useContext(SoundscapeContext);
}
