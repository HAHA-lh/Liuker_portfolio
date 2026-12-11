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

class FilmProjectorSynth {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private whirGain: GainNode | null = null;
  private whirTimer: number | null = null;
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
    if (!this.noiseBuffer) {
      const len = Math.floor(this.ctx.sampleRate * 0.6);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        // Softened pink-tinted noise avoids harsh digital hiss
        b0 = 0.86 * b0 + white * 0.14;
        b1 = 0.65 * b1 + white * 0.35;
        data[i] = (b0 + b1) * 0.55;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  /** Unlock Web Audio context quietly on the first user gesture without emitting sound. */
  unlock() {
    this.ensureContext(true);
  }

  private ensureWhirLoop(ctx: AudioContext) {
    if (this.whirGain || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 2400;
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    this.whirGain = gain;
  }

  /** Subtle mechanical film-gate latch click when toggling sound on. */
  playLatch() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.triggerSprocketClick(ctx, 0.72);
  }

  /** Trigger a single 35mm Maltese-cross sprocket tick + warm gate thud. */
  private triggerSprocketClick(ctx: AudioContext, intensity: number) {
    const now = ctx.currentTime;
    const clamped = Math.max(0.28, Math.min(1, intensity));
    const jitter = 0.88 + Math.random() * 0.24;

    // Layer 1: Perforation sprocket transient (short filtered noise burst)
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const offset = Math.random() * 0.35;

      const hp = ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.setValueAtTime(1750 * jitter, now);
      hp.Q.setValueAtTime(3.6, now);

      const nGain = ctx.createGain();
      const peak = 0.068 * clamped;
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(peak, now + 0.0022);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.017);

      noise.connect(hp);
      hp.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now, offset, 0.025);
    }

    // Layer 2: Warm projector body mechanical thud (low damped pitch drop)
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(195 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(76 * jitter, now + 0.022);

    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(420, now);

    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.0001, now);
    oGain.gain.linearRampToValueAtTime(0.048 * clamped, now + 0.002);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);

    osc.connect(lp);
    lp.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  /** Advance film transport according to timeline delta & scroll speed (capped at authentic 24fps). */
  advance(deltaSeconds: number, velocity: number) {
    const absDelta = Math.abs(deltaSeconds);
    if (absDelta < 0.0004) return;

    const ctx = this.ensureContext(true);
    if (!ctx || ctx.state !== "running") return;

    this.accumDistance += absDelta;
    // One 35mm frame notch every ~0.075s of cinema timeline travel
    const FRAME_STEP = 0.075;
    const nowMs = performance.now();
    // Cap at ~24fps (42ms min spacing) so rapid scrolls sound like an authentic cinema projector reel
    if (this.accumDistance >= FRAME_STEP && nowMs - this.lastClickAt >= 42) {
      this.accumDistance = this.accumDistance % FRAME_STEP;
      this.lastClickAt = nowMs;
      const intensity = Math.min(1, 0.4 + Math.min(velocity, 12) * 0.05);
      this.triggerSprocketClick(ctx, intensity);
    }

    // Layer 3: Subtle celluloid gate whir while reel is actively moving
    this.ensureWhirLoop(ctx);
    if (this.whirGain) {
      const targetWhir = Math.min(0.014, Math.max(0.0001, velocity * 0.0014));
      this.whirGain.gain.setTargetAtTime(targetWhir, ctx.currentTime, 0.035);
      if (this.whirTimer !== null) window.clearTimeout(this.whirTimer);
      this.whirTimer = window.setTimeout(() => {
        if (this.ctx && this.whirGain) {
          this.whirGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.045);
        }
      }, 110);
    }
  }

  silence() {
    this.accumDistance = 0;
    if (this.whirTimer !== null) {
      window.clearTimeout(this.whirTimer);
      this.whirTimer = null;
    }
    if (this.ctx && this.whirGain) {
      this.whirGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03);
    }
  }

  dispose() {
    this.silence();
    if (this.ctx) {
      this.ctx.close().catch(() => undefined);
      this.ctx = null;
      this.whirGain = null;
      this.noiseBuffer = null;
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
  const synthRef = useRef<FilmProjectorSynth | null>(null);
  const fadeFrameRef = useRef<number>(0);
  const restoreTimerRef = useRef<number | null>(null);
  const lastTimelineFoleyAtRef = useRef<number>(0);

  const getSynth = useCallback(() => {
    if (!synthRef.current) synthRef.current = new FilmProjectorSynth();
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
      const dy = Math.abs(nextY - lastY);
      const dt = Math.max(0.016, (now - lastScrollAt) / 1000);
      lastY = nextY;
      lastScrollAt = now;

      // Avoid double-triggering when the homepage 38s cinema timeline already fed foley
      if (now - lastTimelineFoleyAtRef.current < 90) return;
      if (dy < 1) return;
      if (duckKeysRef.current.size > 0 || playingAudibleVideosRef.current.size > 0) return;
      if (document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      // Map ~56px of vertical subpage scroll to one 35mm film frame notch (0.075s equivalent)
      const equivalentDelta = (dy / 56) * 0.075;
      const equivalentVelocity = Math.min(12, equivalentDelta / dt);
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
