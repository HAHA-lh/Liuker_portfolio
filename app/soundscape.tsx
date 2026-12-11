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

const SOUND_STORAGE_KEY = "liuker-soundscape";
const BGM_SRC = "/media/audio/darkroom-resonance-loop.m4a";
const TARGET_BGM_VOLUME = 0.075; // Whisper-quiet classical darkroom ambiance (~7.5%)

type SoundscapeContextValue = {
  enabled: boolean;
  ducked: boolean;
  toggle: () => void;
  setEnabled: (next: boolean) => void;
  /** Feed timeline scroll delta (in seconds) + instantaneous velocity to synthesize 35mm film projector advance. */
  notifyFilmAdvance: (deltaSeconds: number, velocity: number) => void;
  /** Register an active audio-bearing overlay (e.g. Showreel dialog) so BGM ducks smoothly. */
  setMediaDuck: (key: string, active: boolean) => void;
};

const SoundscapeContext = createContext<SoundscapeContextValue>({
  enabled: false,
  ducked: false,
  toggle: () => {},
  setEnabled: () => {},
  notifyFilmAdvance: () => {},
  setMediaDuck: () => {},
});

class MechanicalDetentSynth {
  private ctx: AudioContext | null = null;
  private impulseBuffer: AudioBuffer | null = null;
  private accumDistance = 0;
  private lastClickAt = 0;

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
    if (!this.impulseBuffer) {
      // Crisp 12ms damped micro-impulse for stainless steel detent snap (zero continuous noise)
      const len = Math.max(64, Math.floor(this.ctx.sampleRate * 0.012));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        const decay = Math.exp((-i / len) * 6.5);
        data[i] = (Math.random() * 2 - 1) * decay;
      }
      this.impulseBuffer = buf;
    }
    return this.ctx;
  }

  /** Unlock Web Audio context quietly on the first user gesture without emitting sound. */
  unlock() {
    this.ensureContext(true);
  }

  /** Crisp precision mechanical switch click when toggling score on. */
  playLatch() {
    const ctx = this.ensureContext(true);
    if (!ctx || ctx.state !== "running") return;
    this.triggerMechanicalTick(ctx, 0.85, 1);
  }

  /**
   * Precision mechanical detent click (inspired by Leica aperture ring / Swiss watch crown):
   * ultra-clean 8ms metallic snap + subtle dual harmonic body ping + damped mechanical weight.
   */
  private triggerMechanicalTick(ctx: AudioContext, intensity: number, direction: number) {
    const now = ctx.currentTime;
    const clamped = Math.max(0.32, Math.min(1, intensity));
    // Downward scroll feels slightly weightier; upward scroll slightly crisper
    const dirPitch = direction >= 0 ? 1.0 : 1.09;
    const tolerance = 0.96 + Math.random() * 0.08;
    const pitch = dirPitch * tolerance;

    // Layer 1: Crisp metallic ball-bearing detent transient (4.5ms)
    if (this.impulseBuffer) {
      const snap = ctx.createBufferSource();
      snap.buffer = this.impulseBuffer;

      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(2400, now);

      const res = ctx.createBiquadFilter();
      res.type = "bandpass";
      res.frequency.setValueAtTime(4150 * pitch, now);
      res.Q.setValueAtTime(6.8, now);

      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.0001, now);
      sGain.gain.linearRampToValueAtTime(0.11 * clamped, now + 0.0008);
      sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.0055);

      snap.connect(hp);
      hp.connect(res);
      res.connect(sGain);
      sGain.connect(ctx.destination);
      snap.start(now);
    }

    // Layer 2: Precision machined metal housing overtone (8ms ultra-clean ping)
    const ping = ctx.createOscillator();
    ping.type = "sine";
    ping.frequency.setValueAtTime(1680 * pitch, now);
    ping.frequency.exponentialRampToValueAtTime(1240 * pitch, now + 0.008);

    const pGain = ctx.createGain();
    pGain.gain.setValueAtTime(0.0001, now);
    pGain.gain.linearRampToValueAtTime(0.036 * clamped, now + 0.0009);
    pGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.009);

    ping.connect(pGain);
    pGain.connect(ctx.destination);
    ping.start(now);
    ping.stop(now + 0.011);

    // Layer 3: Compact solid mechanical body weight (10ms damped thock)
    const body = ctx.createOscillator();
    body.type = "triangle";
    body.frequency.setValueAtTime(340 * pitch, now);
    body.frequency.exponentialRampToValueAtTime(112 * pitch, now + 0.009);

    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(620, now);

    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.0001, now);
    bGain.gain.linearRampToValueAtTime(0.052 * clamped, now + 0.0012);
    bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.011);

    body.connect(lp);
    lp.connect(bGain);
    bGain.connect(ctx.destination);
    body.start(now);
    body.stop(now + 0.013);
  }

  /** Advance mechanical dial detent according to scroll distance & speed. */
  advance(deltaSeconds: number, velocity: number) {
    const absDelta = Math.abs(deltaSeconds);
    if (absDelta < 0.0004) return;

    const ctx = this.ensureContext(true);
    if (!ctx || ctx.state !== "running") return;

    this.accumDistance += absDelta;
    // Deliberate, tactile mechanical notch spacing (~0.105s timeline step)
    const DETENT_STEP = 0.105;
    const nowMs = performance.now();
    // Min 52ms spacing keeps fast scrolls silky and prevents harsh buzz
    if (this.accumDistance >= DETENT_STEP && nowMs - this.lastClickAt >= 52) {
      this.accumDistance = this.accumDistance % DETENT_STEP;
      this.lastClickAt = nowMs;
      // Slightly soften amplitude during very fast spins so rapid scrolling stays refined
      const speedSoftener = velocity > 9 ? 0.72 : 1.0;
      const intensity = Math.min(0.92, (0.58 + Math.min(velocity, 8) * 0.035) * speedSoftener);
      this.triggerMechanicalTick(ctx, intensity, deltaSeconds >= 0 ? 1 : -1);
    }
  }

  silence() {
    this.accumDistance = 0;
  }

  dispose() {
    this.silence();
    if (this.ctx) {
      this.ctx.close().catch(() => undefined);
      this.ctx = null;
      this.impulseBuffer = null;
    }
  }
}

export function SoundscapeProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabledState] = useState(false);
  const [ducked, setDucked] = useState(false);

  const enabledRef = useRef(false);
  const duckKeysRef = useRef<Set<string>>(new Set());
  const playingAudibleVideosRef = useRef<Set<HTMLVideoElement>>(new Set());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const synthRef = useRef<MechanicalDetentSynth | null>(null);
  const fadeFrameRef = useRef<number>(0);
  const restoreTimerRef = useRef<number | null>(null);
  const lastTimelineFoleyAtRef = useRef<number>(0);

  const getSynth = useCallback(() => {
    if (!synthRef.current) synthRef.current = new MechanicalDetentSynth();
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
      // Smooth ease-out curve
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
          fadeVolume(TARGET_BGM_VOLUME, 1100, false);
        })
        .catch(() => {
          // Browser blocked autoplay before user gesture; keep state clean
          enabledRef.current = false;
          setEnabledState(false);
        });
    };

    if (audio.paused && audio.currentTime > 0) {
      // Small grace window after video stops before bringing classical score gently back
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
        window.localStorage.setItem(SOUND_STORAGE_KEY, next ? "on" : "off");
      } catch {
        // Ignore private browsing storage restriction
      }
      if (next) {
        getSynth().playLatch();
      }
      syncBgmPlayback();
    },
    [getSynth, syncBgmPlayback],
  );

  const toggle = useCallback(() => {
    setEnabled(!enabledRef.current);
  }, [setEnabled]);

  // 35mm film projector scroll foley stays always active across the site (even when classical BGM is toggled off),
  // pausing cleanly only when audible video is playing or the tab is hidden.
  const notifyFilmAdvance = useCallback(
    (deltaSeconds: number, velocity: number) => {
      if (duckKeysRef.current.size > 0 || playingAudibleVideosRef.current.size > 0) return;
      if (typeof document !== "undefined" && document.hidden) return;
      if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      lastTimelineFoleyAtRef.current = performance.now();
      getSynth().advance(deltaSeconds, velocity);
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

  // Automatically duck BGM whenever any unmuted <video> plays anywhere on the site (and on tab hide)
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

  // Always-on 35mm scroll foley: unlock AudioContext silently on first gesture and drive foley on subpage scrolls too.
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

      // Avoid double-triggering when the homepage 38s cinema timeline already fed foley
      if (now - lastTimelineFoleyAtRef.current < 90) return;
      if (dy < 1) return;
      if (duckKeysRef.current.size > 0 || playingAudibleVideosRef.current.size > 0) return;
      if (document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      // Map ~72px of vertical subpage scroll to one precision mechanical detent notch (0.105s equivalent)
      const equivalentDelta = (signedDy / 72) * 0.105;
      const equivalentVelocity = Math.min(12, Math.abs(equivalentDelta) / dt);
      getSynth().advance(equivalentDelta, equivalentVelocity);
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
      remembered = window.localStorage.getItem(SOUND_STORAGE_KEY) === "on";
    } catch {
      remembered = false;
    }
    if (!remembered) return;

    const unlock = (event: Event) => {
      // Do not double-toggle if the user clicked the SoundToggle button itself
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-sound-toggle]")) return;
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
      toggle,
      setEnabled,
      notifyFilmAdvance,
      setMediaDuck,
    }),
    [ducked, enabled, notifyFilmAdvance, setEnabled, setMediaDuck, toggle],
  );

  return <SoundscapeContext.Provider value={value}>{children}</SoundscapeContext.Provider>;
}

export function useSoundscape() {
  return useContext(SoundscapeContext);
}
