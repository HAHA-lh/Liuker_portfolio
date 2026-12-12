"use client";

import "@fontsource/kanit/latin-400.css";
import "@fontsource/kanit/latin-600.css";
import "@fontsource/kanit/latin-700.css";
import { ArrowUpRight, Play } from "lucide-react";
import Link from "next/link";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { RollText } from "./components/RollText";
import { SCREENING_INDEX_ITEMS } from "./components/screening-index";
import { SoundToggle } from "./components/SoundToggle";
import { MEDIA_PRIORITY, SHOWREEL_VIDEO_SRC, unlockMediaPriority } from "./hero-media";
import { useLanguage } from "./language";
import { mediaUrl } from "./media-delivery";
import { useSoundscape } from "./soundscape";
import "./motion-home.css";

const HomeStaticFallback = lazy(() =>
  import("./components/HomeStaticFallback").then((m) => ({ default: m.HomeStaticFallback })),
);
const ShowreelDialog = lazy(() => import("./components/ShowreelDialog").then((m) => ({ default: m.ShowreelDialog })));
type MotionScene = ReturnType<typeof import("./components/motion/scene.mjs").createMotionScene>;

const DURATION = 38;
const HERO_MOTION_SRC = mediaUrl("/media/motion/hero-paper-20261212.mp4?v=hero02-1080p", "hero");
const HERO_POSTER_SRC = "/motion/assets/hero.webp?v=hero02-1080p";
const PREVIEW_VIDEO_SRCS: Record<string, string> = {
  broadcast: mediaUrl("/media/projects/quiet-tides-preview.mp4", "preview"),
  ballantines: mediaUrl("/media/projects/afterglow-preview.mp4", "preview"),
  character: mediaUrl("/media/projects/silent-ad-preview.mp4", "preview"),
  shanhaijing: mediaUrl("/media/projects/project-2026-08-31-02-preview.mp4", "preview"),
  honor: mediaUrl("/media/projects/orbital-form-preview.mp4", "preview"),
  how: mediaUrl("/media/projects/kinetic-type-preview.mp4", "preview"),
  "vw-cc": mediaUrl("/media/projects/outline-of-wind-preview.mp4", "preview"),
  "ghost-stories": mediaUrl("/media/projects/ancient-time-travel-ghost-stories-preview.mp4", "preview"),
};

const chapters = [
  { hash: "home", time: 0, zh: "首页", en: "Home" },
  { hash: "the-frame", time: 9.8, zh: "进入画面", en: "The frame" },
  { hash: "services", time: 16.8, zh: "创作方向", en: "Services" },
  { hash: "project-field", time: 24, zh: "精选作品", en: "Selected work" },
  { hash: "about", time: 30, zh: "关于我", en: "About" },
  { hash: "contact", time: 36, zh: "联系合作", en: "Contact" },
];

const workCards = [
  { col: -1, row: -1, href: "/work/quiet-tides", zh: "播", en: "BO" },
  { col: 0, row: -1, href: "/work/afterglow", zh: "百龄坛", en: "Ballantine's" },
  { col: 1, row: -1, href: "/work/silent-ad", zh: "小电视形象展示", en: "Bilibili TV Character" },
  { col: -1, row: 0, href: "/work/project-2026-08-31-02", zh: "山海经 × 白桃饮料", en: "Classic of Mountains and Seas × White Peach" },
  { col: 0, row: 0, href: "/work", zh: "浏览全部作品", en: "Explore all work" },
  { col: 1, row: 0, href: "/work/orbital-form", zh: "华为荣耀", en: "HONOR" },
  { col: -1, row: 1, href: "/work/kinetic-type", zh: "HOW_Bra", en: "HOW_Bra" },
  { col: 0, row: 1, href: "/work/outline-of-wind", zh: "大众 CC", en: "Volkswagen CC" },
  { col: 1, row: 1, href: "/work/ancient-time-travel-ghost-stories", zh: "古代穿越怪谈", en: "Ancient Time-Travel Ghost Stories" },
];

const SETTLED_GALLERY_SCALE = 0.46;
const box = (x: number, y: number, w: number, h: number): CSSProperties => ({
  left: `${x / 16}%`,
  top: `${y / 9}%`,
  width: `${w / 16}%`,
  height: `${h / 9}%`,
});

const smoothstep = (n: number) => {
  const v = Math.max(0, Math.min(1, n));
  return v * v * (3 - 2 * v);
};

type TimelineSlice = {
  heroVisible: boolean;
  canvasHeaderVisible: boolean;
  servicesVisible: boolean;
  galleryActive: boolean;
  contactActive: boolean;
  utilitiesVisible: boolean;
  dark: boolean;
  chapterIndex: number;
};

function computeSlice(t: number): TimelineSlice {
  return {
    heroVisible: t < 4.9,
    canvasHeaderVisible: t >= 15.2,
    servicesVisible: t >= 15.2 && t < 18.2,
    galleryActive: t >= 21.4 && t < 25.2,
    contactActive: t >= 34.4,
    utilitiesVisible: t >= 4.2,
    dark: t < 7.4 || (t >= 20.1 && t < 29) || t >= 34.4,
    chapterIndex: [0, 7.1, 11, 18, 29, 32].reduce((active, start, i) => (t >= start ? i : active), 0),
  };
}

function sameSlice(a: TimelineSlice, b: TimelineSlice) {
  return (
    a.heroVisible === b.heroVisible &&
    a.canvasHeaderVisible === b.canvasHeaderVisible &&
    a.servicesVisible === b.servicesVisible &&
    a.galleryActive === b.galleryActive &&
    a.contactActive === b.contactActive &&
    a.utilitiesVisible === b.utilitiesVisible &&
    a.dark === b.dark &&
    a.chapterIndex === b.chapterIndex
  );
}

export function MotionHome() {
  const { language, setLanguage } = useLanguage();
  const { notifyFilmAdvance, setMediaDuck } = useSoundscape();
  const zh = language === "zh";
  const english = !zh;

  const journey = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const progressBar = useRef<HTMLDivElement>(null);
  const heroOverlayRef = useRef<HTMLDivElement>(null);
  const scene = useRef<MotionScene | null>(null);
  const timeRef = useRef(0);
  const languageRef = useRef(language);
  const pauseRef = useRef(false);

  const [eligible, setEligible] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const [staticView, setStaticView] = useState(false);
  const [paused, setPaused] = useState(false);
  const [slice, setSlice] = useState<TimelineSlice>(() => computeSlice(0));
  const [showreel, setShowreel] = useState(false);
  const [notice, setNotice] = useState("");
  const [hoveredScreeningIndex, setHoveredScreeningIndex] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hotspotHoverRef = useRef<string | null>(null);
  const hotspotPressedRef = useRef<string | null>(null);

  const syncHotspot = useCallback((nextHover: string | null, nextPressed: string | null) => {
    hotspotHoverRef.current = nextHover;
    hotspotPressedRef.current = nextPressed;
    scene.current?.setHotspotState(nextHover, nextPressed);
  }, []);

  const bindHotspot = useCallback(
    (id: string) => ({
      onPointerEnter: () => syncHotspot(id, hotspotPressedRef.current),
      onPointerLeave: () =>
        syncHotspot(
          hotspotHoverRef.current === id ? null : hotspotHoverRef.current,
          hotspotPressedRef.current === id ? null : hotspotPressedRef.current,
        ),
      onPointerDown: () => syncHotspot(id, id),
      onPointerUp: () => syncHotspot(hotspotHoverRef.current, hotspotPressedRef.current === id ? null : hotspotPressedRef.current),
      onPointerCancel: () =>
        syncHotspot(
          hotspotHoverRef.current === id ? null : hotspotHoverRef.current,
          hotspotPressedRef.current === id ? null : hotspotPressedRef.current,
        ),
      onFocus: () => syncHotspot(id, hotspotPressedRef.current),
      onBlur: () =>
        syncHotspot(
          hotspotHoverRef.current === id ? null : hotspotHoverRef.current,
          hotspotPressedRef.current === id ? null : hotspotPressedRef.current,
        ),
    }),
    [syncHotspot],
  );

  const enhanced = eligible === true && ready && !staticView;
  const showStaticFallback = staticView || eligible === false;
  const closeReel = useCallback(() => setShowreel(false), []);

  useEffect(() => {
    const desktop = matchMedia("(min-width: 960px)");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setEligible(desktop.matches && !reduce.matches);
    update();
    desktop.addEventListener("change", update);
    reduce.addEventListener("change", update);
    return () => {
      desktop.removeEventListener("change", update);
      reduce.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    languageRef.current = language;
    scene.current?.setLanguage(language);
  }, [language]);

  useEffect(() => {
    pauseRef.current = paused || showreel;
    scene.current?.setPaused(pauseRef.current);
  }, [paused, showreel]);

  useEffect(() => {
    setMediaDuck("home-showreel", showreel);
    return () => setMediaDuck("home-showreel", false);
  }, [setMediaDuck, showreel]);

  useEffect(() => () => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
  }, []);

  useEffect(() => {
    if (!eligible || staticView || !canvas.current) return;
    let cancelled = false;
    let instance: MotionScene | null = null;
    const element = canvas.current;

    const start = async () => {
      try {
        const { createMotionScene } = await import("./components/motion/scene.mjs");
        if (cancelled) return;
        instance = createMotionScene(element, {
          assetBase: "/motion/assets",
          heroVideoSrc: HERO_MOTION_SRC,
          heroPosterSrc: HERO_POSTER_SRC,
          previewVideoSrcs: PREVIEW_VIDEO_SRCS,
          language: languageRef.current,
        });
        scene.current = instance;
        await instance.ready;
        if (cancelled) return;
        instance.setProgress(timeRef.current);
        instance.startLive();
        instance.setPaused(pauseRef.current);
        document.documentElement.dataset.siteReady = "true";
        document.dispatchEvent(new Event("liuker:site-ready"));
        unlockMediaPriority(MEDIA_PRIORITY.archive);
        setReady(true);
      } catch {
        instance?.dispose();
        scene.current = null;
        if (!cancelled) setStaticView(true);
      }
    };

    void start();
    return () => {
      cancelled = true;
      instance?.dispose();
      scene.current = null;
      setReady(false);
    };
  }, [eligible, staticView]);

  const goTo = useCallback((next: number, hash?: string) => {
    const root = journey.current;
    if (!root) return;
    const range = Math.max(1, root.offsetHeight - innerHeight);
    const top = root.getBoundingClientRect().top + scrollY;
    if (hash) history.replaceState(null, "", `#${hash}`);
    scrollTo({ top: top + (next / DURATION) * range, behavior: "smooth" });
  }, []);

  useEffect(() => {
    if (!enhanced) return;
    let frame = 0;
    let lastNow = 0;
    let targetTime = timeRef.current;

    const readScrollTarget = () => {
      const root = journey.current;
      if (!root) return targetTime;
      const range = Math.max(1, root.offsetHeight - innerHeight);
      return Math.max(0, Math.min(DURATION, (-root.getBoundingClientRect().top / range) * DURATION));
    };

    const applyTimeline = (next: number) => {
      timeRef.current = next;
      scene.current?.setProgress(next);

      if (next > 0.2) {
        scene.current?.setPreviewAsset(null);
      }

      if (progressBar.current) {
        progressBar.current.style.transform = `scaleX(${next / DURATION})`;
      }

      if (heroOverlayRef.current) {
        const heroAlpha = 1 - smoothstep((next - 3.4) / 1.4);
        heroOverlayRef.current.style.opacity = heroAlpha.toFixed(3);
        heroOverlayRef.current.style.pointerEvents = heroAlpha > 0.12 ? "auto" : "none";
      }

      const nextSlice = computeSlice(next);
      const staleHover = hotspotHoverRef.current;
      if (
        staleHover &&
        ((staleHover.startsWith("service-") && !nextSlice.servicesVisible) ||
          (staleHover.startsWith("contact-") && !nextSlice.contactActive) ||
          (staleHover.startsWith("nav-") && !nextSlice.canvasHeaderVisible))
      ) {
        hotspotHoverRef.current = null;
        hotspotPressedRef.current = null;
        scene.current?.setHotspotState(null, null);
      }
      setSlice((prev) => (sameSlice(prev, nextSlice) ? prev : nextSlice));
    };

    const tick = (now: number) => {
      frame = 0;
      targetTime = readScrollTarget();
      const dt = lastNow ? Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000)) : 1 / 60;
      lastNow = now;

      const diff = targetTime - timeRef.current;
      if (Math.abs(diff) < 0.0012) {
        applyTimeline(targetTime);
        lastNow = 0;
        return;
      }

      // Frame-rate-independent exponential damping smooths discrete mouse-wheel notches into cinema motion.
      const ease = 1 - Math.exp(-dt * 15);
      const stepDelta = diff * ease;
      const nextTime = timeRef.current + stepDelta;
      applyTimeline(nextTime);
      notifyFilmAdvance(stepDelta, Math.abs(stepDelta) / dt);
      frame = requestAnimationFrame(tick);
    };

    const schedule = () => {
      targetTime = readScrollTarget();
      if (!frame) {
        lastNow = 0;
        frame = requestAnimationFrame(tick);
      }
    };

    const snap = () => {
      targetTime = readScrollTarget();
      applyTimeline(targetTime);
    };

    const restoreHash = () => {
      const hash = location.hash.slice(1);
      const chapter = chapters.find((c) => c.hash === hash);
      if (chapter) goTo(chapter.time);
      else if (hash === "experience" || hash === "studio") goTo(30);
      else if (hash === "work" || hash === "projects") goTo(24);
    };

    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", snap);
    addEventListener("hashchange", restoreHash);
    snap();
    restoreHash();

    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", schedule);
      removeEventListener("resize", snap);
      removeEventListener("hashchange", restoreHash);
    };
  }, [enhanced, goTo, notifyFilmAdvance]);

  useEffect(() => {
    if (!showreel) return;
    const previous = document.activeElement as HTMLElement | null;
    const trap = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
      const items = dialog?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], video[controls], [tabindex="0"]');
      if (!items?.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    addEventListener("keydown", trap);
    return () => {
      removeEventListener("keydown", trap);
      previous?.focus({ preventScroll: true });
    };
  }, [showreel]);

  const copyWechat = useCallback(async () => {
    try {
      await navigator.clipboard.writeText("a541067143");
      setNotice(english ? "WeChat ID copied: a541067143" : "微信号已复制：a541067143");
    } catch {
      setNotice("WeChat: a541067143");
    }
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 3500);
  }, [english]);

  const activeScreeningItem = hoveredScreeningIndex
    ? SCREENING_INDEX_ITEMS.find((item) => item.slug === hoveredScreeningIndex) ?? null
    : null;

  const {
    heroVisible,
    canvasHeaderVisible,
    servicesVisible,
    galleryActive,
    contactActive,
    utilitiesVisible,
    dark,
    chapterIndex,
  } = slice;

  return (
    <main
      className="motion-home"
      id="home"
      data-dark={dark ? "true" : "false"}
      data-release="screening-room-20261211"
    >
      <a className="motion-skip" href={enhanced ? "#project-field" : "#motion-static-top"}>
        {english ? "Skip to work" : "跳转至作品"}
      </a>

      {showStaticFallback ? (
        <Suspense fallback={<div className="cs-home" style={{ minHeight: "100svh", background: "#0b0b0c" }} />}>
          <HomeStaticFallback
            onOpenShowreel={() => setShowreel(true)}
            onCopyWechat={copyWechat}
            canEnableMotion={eligible === true && staticView}
            onEnableMotion={() => {
              setStaticView(false);
              scrollTo(0, 0);
            }}
          />
        </Suspense>
      ) : null}

      <div ref={journey} className="motion-desktop-journey" hidden={showStaticFallback} aria-hidden={showStaticFallback || undefined}>
        <div className="motion-desktop-viewport">
          <div className="motion-desktop-stage">
            <canvas
              ref={canvas}
              width={1600}
              height={900}
              role="img"
              aria-label={english ? "LIUKER interactive cinema portfolio timeline" : "LIUKER 交互式电影分镜作品集"}
            />

            {/* Instant SSR hero screening backdrop so desktop first-paint is immediate with zero flash before canvas takes over */}
            {!ready ? (
              <div className="sr-instant-poster" aria-hidden="true">
                <img
                  src={HERO_POSTER_SRC}
                  alt=""
                  width={1920}
                  height={1080}
                  fetchPriority="high"
                  decoding="async"
                />
              </div>
            ) : null}

            {/* CONCEPT 01: SWISS DIGITAL SCREENING ROOM HERO OVERLAY */}
            <div
              ref={heroOverlayRef}
              className="hero-stage-overlay"
              aria-hidden={!heroVisible || undefined}
            >
              {/* 1px Swiss architectural darkroom grid aligned pixel-exact to the 1600x900 canvas */}
              <div className="sr-grid-lines" aria-hidden="true">
                <span className="sr-hline sr-hline-top" />
                <span className="sr-hline sr-hline-frame-top" />
                <span className="sr-hline sr-hline-frame-bottom" />
                <span className="sr-hline sr-hline-bottom" />
                <span className="sr-vline sr-vline-left" />
                <span className="sr-vline sr-vline-mid" />
                <span className="sr-vline sr-vline-right" />
              </div>

              {/* Top Screening Room Bar */}
              <header className="sr-topbar">
                <button
                  type="button"
                  className="sr-brand"
                  onClick={() => goTo(0, "home")}
                  aria-label={zh ? "回到首页顶部" : "Back to top"}
                >
                  LIUKER<span className="sr-dot" aria-hidden="true">.</span>
                </button>

                <nav className="sr-nav" aria-label={zh ? "主导航" : "Main navigation"}>
                  <Link href="/work" prefetch={false} className="roll-trigger">
                    <RollText>{zh ? "作品" : "WORK"}</RollText>
                  </Link>
                  <a
                    href="#about"
                    className="roll-trigger"
                    onClick={(event) => {
                      event.preventDefault();
                      goTo(30, "about");
                    }}
                  >
                    <RollText>{zh ? "关于" : "STUDIO"}</RollText>
                  </a>
                  <button type="button" className="roll-trigger" onClick={() => setShowreel(true)} aria-haspopup="dialog">
                    <RollText>{zh ? "作品集" : "REEL"}</RollText>
                  </button>
                </nav>

                <div className="sr-topbar-right">
                  <SoundToggle variant="hero" />
                  <button
                    type="button"
                    className="sr-lang-btn roll-trigger"
                    onClick={() => {
                      setLanguage(zh ? "en" : "zh");
                      setNotice("");
                    }}
                    aria-label={zh ? "Switch to English" : "切换中文"}
                  >
                    <RollText>{zh ? "EN" : "中文"}</RollText>
                  </button>
                  <Link href="/contact" prefetch={false} className="sr-talk-pill roll-trigger">
                    <RollText>
                      {zh ? "联系合作" : "LET’S TALK"}
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </RollText>
                  </Link>
                </div>
              </header>

              {/* Left Architectural Manifesto Cell */}
              <div className="sr-copy-cell">
                <p className="sr-eyebrow cinema-diode">
                  {zh ? "独立视觉创作者" : "INDEPENDENT VISUAL CREATOR"}
                </p>
                <h1 className="sr-headline">
                  <span>BEYOND</span>
                  <span>THE FRAME</span>
                </h1>
                <p className="sr-subline">
                  {zh ? "影像 · AI / CGI · 动态导演" : "Film · AI / CGI · Motion Direction"}
                </p>
              </div>

              {/* Right Screening Window Overlay (Canvas renders live 16:9 video cleanly unobstructed beneath) */}
              <div
                className="sr-screen-cell"
                data-previewing={hoveredScreeningIndex !== null ? "true" : undefined}
              >
                <div className="sr-rec-meta" aria-live="polite">
                  <span className="sr-rec-dot" aria-hidden="true" />
                  {activeScreeningItem ? (
                    <>
                      <span>
                        {zh ? "预览" : "PREVIEW"} {activeScreeningItem.index} /{" "}
                        {zh ? activeScreeningItem.zh : activeScreeningItem.en}
                      </span>
                      <span>{activeScreeningItem.duration}</span>
                    </>
                  ) : (
                    <>
                      <span>REC 24FPS</span>
                      <span>00:01:47</span>
                    </>
                  )}
                </div>

                <a
                  href={SHOWREEL_VIDEO_SRC}
                  className="sr-play-trigger"
                  aria-haspopup="dialog"
                  aria-label={zh ? "播放 2026 Showreel 作品集" : "Play 2026 Showreel"}
                  onClick={(event) => {
                    event.preventDefault();
                    setShowreel(true);
                  }}
                >
                  <span className="sr-play-dock">
                    <span className="sr-play-disc" aria-hidden="true">
                      <Play size={14} fill="currentColor" strokeWidth={0} />
                    </span>
                    <span className="sr-play-copy">
                      <strong>{zh ? "播放作品集" : "PLAY SHOWREEL"}</strong>
                      <small>2026 REEL · 01:47</small>
                    </span>
                    <ArrowUpRight className="sr-play-arrow" size={14} aria-hidden="true" />
                  </span>
                </a>

                <span className="sr-screen-spec" aria-hidden="true">
                  4K · 24FPS · STEREO
                </span>
              </div>

              {/* Bottom Interactive Project Index Strip */}
              <div className="sr-bottom-strip">
                <nav className="sr-index-nav" aria-label={zh ? "精选代表作快速预览" : "Featured project switcher"}>
                  {SCREENING_INDEX_ITEMS.map((item) => {
                    const active = hoveredScreeningIndex === item.slug;
                    return (
                      <Link
                        key={item.slug}
                        href={`/work/${item.slug}`}
                        prefetch={false}
                        className={`sr-index-item roll-trigger${active ? " is-active" : ""}`}
                        onPointerEnter={(event) => {
                          if (event.pointerType === "touch") return;
                          setHoveredScreeningIndex(item.slug);
                          scene.current?.setPreviewAsset(item.asset);
                        }}
                        onMouseMove={() => {
                          if (hoveredScreeningIndex !== item.slug) {
                            setHoveredScreeningIndex(item.slug);
                            scene.current?.setPreviewAsset(item.asset);
                          }
                        }}
                        onPointerLeave={() => {
                          setHoveredScreeningIndex(null);
                          scene.current?.setPreviewAsset(null);
                        }}
                        onMouseLeave={() => {
                          setHoveredScreeningIndex(null);
                          scene.current?.setPreviewAsset(null);
                        }}
                        onFocus={() => {
                          setHoveredScreeningIndex(item.slug);
                          scene.current?.setPreviewAsset(item.asset);
                        }}
                        onBlur={() => {
                          setHoveredScreeningIndex(null);
                          scene.current?.setPreviewAsset(null);
                        }}
                      >
                        <span className="sr-index-num">{item.index}</span>
                        <RollText className="sr-index-name">{zh ? item.zh : item.en}</RollText>
                      </Link>
                    );
                  })}
                </nav>

                <button
                  type="button"
                  className="sr-scroll-cue roll-trigger"
                  onClick={() => goTo(9.8, "the-frame")}
                >
                  <RollText>
                    <span>{zh ? "向下滚动" : "SCROLL"}</span>
                    <span aria-hidden="true">↓</span>
                  </RollText>
                </button>
              </div>
            </div>

            {/* ORIGINAL 38s TIMELINE INTERACTIVE HOTSPOTS (Chapters 03–06) */}
            {canvasHeaderVisible && (
              <nav aria-label={english ? "Primary navigation" : "主导航"}>
                <button type="button" className="motion-hotspot" style={box(52, 24, 175, 52)} onClick={() => goTo(0, "home")} aria-label={english ? "Back to top" : "回到顶部"} {...bindHotspot("nav-brand")} />
                <Link prefetch={false} className="motion-hotspot" style={box(646, 32, 92, 38)} href="/work" aria-label={english ? "Work" : "作品"} {...bindHotspot("nav-work")} />
                <a className="motion-hotspot" style={box(756, 32, 108, 38)} href="#about" onClick={(e) => { e.preventDefault(); goTo(30, "about"); }} aria-label={english ? "Studio and about" : "关于我"} {...bindHotspot("nav-about")} />
                <Link prefetch={false} className="motion-hotspot" style={box(1352, 18, 192, 60)} href="/contact" aria-label={english ? "Let's talk" : "联系合作"} {...bindHotspot("nav-contact")} />
              </nav>
            )}

            {servicesVisible && (
              <nav aria-label={english ? "Creative services" : "创作方向"}>
                {[
                  { id: "service-0", href: "/portfolio/film-post", y: 255, zh: "品牌影片", en: "Brand film" },
                  { id: "service-1", href: "/portfolio/aigc", y: 417, zh: "AI / CGI", en: "AI / CGI" },
                  { id: "service-2", href: "/work", y: 579, zh: "动态设计", en: "Motion design" },
                ].map((item) => (
                  <Link prefetch={false} key={item.href} className="motion-hotspot" style={box(1120, item.y, 420, 128)} href={item.href} aria-label={english ? item.en : item.zh} {...bindHotspot(item.id)} />
                ))}
              </nav>
            )}

            {galleryActive && (
              <nav aria-label={english ? "Selected projects" : "精选项目"}>
                {workCards.map((card, i) => (
                  <Link
                    prefetch={false}
                    key={i}
                    className="motion-hotspot motion-project-hotspot"
                    style={box(
                      800 + card.col * 660 * SETTLED_GALLERY_SCALE - 305 * SETTLED_GALLERY_SCALE,
                      510 + card.row * 435 * SETTLED_GALLERY_SCALE - 171.5625 * SETTLED_GALLERY_SCALE,
                      610 * SETTLED_GALLERY_SCALE,
                      343.125 * SETTLED_GALLERY_SCALE,
                    )}
                    href={card.href}
                    aria-label={english ? card.en : card.zh}
                  >
                    <span>{card.href === "/work" ? (english ? "All work ↗" : "全部作品 ↗") : (english ? "View project ↗" : "查看作品 ↗")}</span>
                  </Link>
                ))}
                <Link prefetch={false} className="motion-all-work" href="/work">{english ? "View all work ↗" : "浏览全部作品 ↗"}</Link>
              </nav>
            )}

            {contactActive && (
              <>
                <a className="motion-hotspot" style={box(65, 688, 540, 66)} href="mailto:541067143@qq.com" aria-label={english ? "Email 541067143@qq.com" : "发送邮件至 541067143@qq.com"} {...bindHotspot("contact-email")} />
                <button type="button" className="motion-hotspot" style={box(65, 755, 370, 55)} onClick={copyWechat} aria-label={english ? "Copy WeChat ID a541067143" : "复制微信号 a541067143"} {...bindHotspot("contact-wechat")} />
                <a className="motion-hotspot" style={box(1310, 755, 235, 55)} href="tel:+8615072059913" aria-label={english ? "Call 15072059913" : "拨打 15072059913"} {...bindHotspot("contact-phone")} />
                <Link prefetch={false} className="motion-hotspot" style={box(1390, 650, 160, 120)} href="/contact" aria-label={english ? "Start a project" : "发起合作需求"} {...bindHotspot("contact-enter")} />
              </>
            )}

            {utilitiesVisible && (
              <div className="motion-utilities" role="toolbar" aria-label={english ? "Timeline controls" : "画面与播放控制"}>
                <button type="button" onClick={() => setShowreel(true)}>
                  {english ? "Showreel ↗" : "播放作品集 ↗"}
                </button>
                <SoundToggle variant="footnote" />
                <button type="button" onClick={() => { setLanguage(english ? "zh" : "en"); setNotice(""); }} aria-label={english ? "切换中文" : "Switch to English"}>
                  {english ? "中文" : "EN"}
                </button>
                <button type="button" onClick={() => setPaused(!paused)} aria-pressed={paused}>
                  {paused ? (english ? "Play motion" : "播放动态") : (english ? "Pause motion" : "暂停动态")}
                </button>
                <button type="button" onClick={() => { setStaticView(true); scrollTo(0, 0); }}>
                  {english ? "Simple view" : "简洁浏览"}
                </button>
              </div>
            )}
          </div>

          <nav className="motion-chapters" aria-label={english ? "Jump to a section" : "跳转章节"}>
            {chapters.map((chapter, i) => (
              <a
                key={chapter.hash}
                href={`#${chapter.hash}`}
                aria-label={english ? chapter.en : chapter.zh}
                aria-current={i === chapterIndex ? "step" : undefined}
                onClick={(e) => { e.preventDefault(); goTo(chapter.time, chapter.hash); }}
              >
                <span className="motion-chapter-tip" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")} {english ? chapter.en : chapter.zh}
                </span>
              </a>
            ))}
          </nav>

          <div ref={progressBar} className="motion-scroll-progress" aria-hidden="true" style={{ transform: "scaleX(0)" }} />
        </div>
      </div>

      {notice && <div className="motion-notice" role="status">{notice}</div>}
      {showreel && (
        <Suspense fallback={<div className="motion-notice" role="status">{english ? "Opening showreel…" : "正在打开作品集…"}</div>}>
          <ShowreelDialog open onClose={closeReel} />
        </Suspense>
      )}
    </main>
  );
}
