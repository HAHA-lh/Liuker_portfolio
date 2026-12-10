"use client";

import "@fontsource/kanit/400.css";
import "@fontsource/kanit/500.css";
import "@fontsource/kanit/600.css";
import "@fontsource/kanit/700.css";
import { ArrowUpRight, Play } from "lucide-react";
import Link from "next/link";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { ContactSheetWordmark } from "./components/ContactSheetWordmark";
import {
  CONTACT_SHEET_SLOTS,
  HomeStaticFallback,
  HoverPreviewVideo,
  SCREENING_INDEX_ITEMS,
  type HeroStyle,
} from "./components/HomeStaticFallback";
import { projects } from "./content";
import { MEDIA_PRIORITY, SHOWREEL_VIDEO_SRC, unlockMediaPriority } from "./hero-media";
import { useLanguage } from "./language";
import { mediaUrl } from "./media-delivery";
import "./motion-home.css";

const ShowreelDialog = lazy(() => import("./components/ShowreelDialog").then((m) => ({ default: m.ShowreelDialog })));
type MotionScene = ReturnType<typeof import("./components/motion/scene.mjs").createMotionScene>;

const DURATION = 38;
const HERO_MOTION_SRC = mediaUrl("/media/motion/hero-paper-20261114.mp4?v=paper01", "hero");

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
    galleryActive: t >= 20.8 && t < 25.2,
    contactActive: t >= 34.4,
    utilitiesVisible: t >= 4.2,
    dark: t < 7.4 || (t >= 20.8 && t < 29) || t >= 34.4,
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
  const zh = language === "zh";
  const english = !zh;

  const journey = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const progressBar = useRef<HTMLDivElement>(null);
  const heroOverlayRef = useRef<HTMLDivElement>(null);
  const scene = useRef<MotionScene | null>(null);
  const timeRef = useRef(0);
  const languageRef = useRef(language);
  const heroStyleRef = useRef<HeroStyle>("04");
  const pauseRef = useRef(false);

  const [heroStyle, setHeroStyleState] = useState<HeroStyle>("04");
  const [eligible, setEligible] = useState(false);
  const [ready, setReady] = useState(false);
  const [staticView, setStaticView] = useState(false);
  const [paused, setPaused] = useState(false);
  const [slice, setSlice] = useState<TimelineSlice>(() => computeSlice(0));
  const [showreel, setShowreel] = useState(false);
  const [notice, setNotice] = useState("");
  const [hoveredScreeningIndex, setHoveredScreeningIndex] = useState<string | null>(null);
  const [hoveredContactSlot, setHoveredContactSlot] = useState<string | null>(null);
  const [pipHovered, setPipHovered] = useState(false);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const enhanced = eligible && ready && !staticView;
  const closeReel = useCallback(() => setShowreel(false), []);

  const selectHeroStyle = useCallback((nextStyle: HeroStyle) => {
    heroStyleRef.current = nextStyle;
    setHeroStyleState(nextStyle);
    setHoveredScreeningIndex(null);
    setHoveredContactSlot(null);
    setPipHovered(false);
    scene.current?.setPreviewAsset(null);
    scene.current?.setHeroStyle(nextStyle);
  }, []);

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
        const [{ createMotionScene }] = await Promise.all([
          import("./components/motion/scene.mjs"),
          document.fonts.load('156px "LIUKER Display"').catch(() => []),
        ]);
        if (cancelled) return;
        instance = createMotionScene(element, {
          assetBase: "/motion/assets",
          heroVideoSrc: HERO_MOTION_SRC,
          language: languageRef.current,
          heroStyle: heroStyleRef.current,
        });
        scene.current = instance;
        await instance.ready;
        if (cancelled) return;
        instance.setHeroStyle(heroStyleRef.current);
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

    const update = () => {
      frame = 0;
      const root = journey.current;
      if (!root) return;
      const range = Math.max(1, root.offsetHeight - innerHeight);
      const next = Math.max(0, Math.min(DURATION, (-root.getBoundingClientRect().top / range) * DURATION));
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
      setSlice((prev) => (sameSlice(prev, nextSlice) ? prev : nextSlice));
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    const restoreHash = () => {
      const hash = location.hash.slice(1);
      if (hash === "concept-04") {
        selectHeroStyle("04");
        goTo(0);
        return;
      }
      if (hash === "concept-03") {
        selectHeroStyle("03");
        goTo(0);
        return;
      }
      if (hash === "concept-01") {
        selectHeroStyle("01");
        goTo(0);
        return;
      }
      const chapter = chapters.find((c) => c.hash === hash);
      if (chapter) goTo(chapter.time);
      else if (hash === "experience" || hash === "studio") goTo(30);
      else if (hash === "work" || hash === "projects") goTo(24);
    };

    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule);
    addEventListener("hashchange", restoreHash);
    update();
    restoreHash();

    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", schedule);
      removeEventListener("resize", schedule);
      removeEventListener("hashchange", restoreHash);
    };
  }, [enhanced, goTo, selectHeroStyle]);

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
      previous?.focus();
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

  const pipProject = projects.find((item) => item.slug === "ancient-time-travel-ghost-stories");
  const nextHeroStyle: HeroStyle = heroStyle === "01" ? "03" : heroStyle === "03" ? "04" : "01";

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
      data-hero-style={heroStyle}
      data-release="cinema-motion-20261211"
    >
      <a className="motion-skip" href={enhanced ? "#project-field" : "#motion-static-top"}>
        {english ? "Skip to work" : "跳转至作品"}
      </a>

      <div hidden={enhanced} aria-hidden={enhanced || undefined}>
        <HomeStaticFallback
          heroStyle={heroStyle}
          onSelectHeroStyle={selectHeroStyle}
          onOpenShowreel={() => setShowreel(true)}
          onCopyWechat={copyWechat}
          canEnableMotion={eligible && staticView}
          onEnableMotion={() => {
            setStaticView(false);
            scrollTo(0, 0);
          }}
        />
      </div>

      <div ref={journey} className="motion-desktop-journey" hidden={!enhanced} aria-hidden={!enhanced || undefined}>
        <div className="motion-desktop-viewport">
          <div className="motion-desktop-stage">
            <canvas
              ref={canvas}
              width={1600}
              height={900}
              role="img"
              aria-label={english ? "LIUKER interactive cinema portfolio timeline" : "LIUKER 交互式电影分镜作品集"}
            />

            {/* FIRST-FOLD HIGH-CRAFT HERO OVERLAY (Fades cleanly into the 38s Canvas motion timeline) */}
            <div
              ref={heroOverlayRef}
              className={`hero-stage-overlay hero-stage-${heroStyle}`}
              aria-hidden={!heroVisible || undefined}
            >
              {heroStyle === "01" ? (
                <>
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
                      <Link href="/work">{zh ? "作品" : "WORK"}</Link>
                      <a
                        href="#about"
                        onClick={(event) => {
                          event.preventDefault();
                          goTo(30, "about");
                        }}
                      >
                        {zh ? "关于" : "STUDIO"}
                      </a>
                      <button type="button" onClick={() => setShowreel(true)} aria-haspopup="dialog">
                        {zh ? "作品集" : "REEL"}
                      </button>
                    </nav>

                    <div className="sr-topbar-right">
                      <div className="sr-mode-switch" role="group" aria-label={zh ? "切换首屏方案" : "Switch hero layout"}>
                        {(["01", "03", "04"] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            className={heroStyle === mode ? "is-active" : undefined}
                            onClick={() => selectHeroStyle(mode)}
                            aria-pressed={heroStyle === mode}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="sr-lang-btn"
                        onClick={() => {
                          setLanguage(zh ? "en" : "zh");
                          setNotice("");
                        }}
                        aria-label={zh ? "Switch to English" : "切换中文"}
                      >
                        {zh ? "EN" : "中文"}
                      </button>
                      <Link href="/contact" className="sr-talk-pill">
                        {zh ? "联系合作" : "LET’S TALK"}
                        <ArrowUpRight size={13} aria-hidden="true" />
                      </Link>
                    </div>
                  </header>

                  {/* Left Architectural Manifesto Cell */}
                  <div className="sr-copy-cell">
                    <p className="sr-eyebrow">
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

                  {/* Right Screening Window Overlay (Canvas renders live 16:9 video directly beneath) */}
                  <div className="sr-screen-cell">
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
                      <span className="sr-play-ring">
                        <span>{zh ? "播放作品集" : "PLAY REEL"}</span>
                        <Play size={14} fill="currentColor" aria-hidden="true" />
                      </span>
                    </a>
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
                            className={`sr-index-item${active ? " is-active" : ""}`}
                            onMouseEnter={() => {
                              setHoveredScreeningIndex(item.slug);
                              scene.current?.setPreviewAsset(item.asset);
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
                            <span className="sr-index-name">{zh ? item.zh : item.en}</span>
                          </Link>
                        );
                      })}
                    </nav>

                    <button
                      type="button"
                      className="sr-scroll-cue"
                      onClick={() => goTo(9.8, "the-frame")}
                    >
                      <span>{zh ? "向下滚动" : "SCROLL"}</span>
                      <span aria-hidden="true">↓</span>
                    </button>
                  </div>
                </>
              ) : heroStyle === "03" ? (
                <>
                  {/* CONCEPT 03 OVERLAY ALIGNED TO THE SAME 38s CANVAS ENGINE */}
                  <header className="sr-topbar sr-topbar-cs">
                    <button
                      type="button"
                      className="sr-brand"
                      onClick={() => goTo(0, "home")}
                      aria-label={zh ? "回到首页顶部" : "Back to top"}
                    >
                      LIUKER<span className="sr-dot" aria-hidden="true">.</span>
                    </button>

                    <nav className="sr-nav" aria-label={zh ? "主导航" : "Main navigation"}>
                      <Link href="/work">{zh ? "作品索引" : "INDEX"}</Link>
                      <button type="button" onClick={() => setShowreel(true)} aria-haspopup="dialog">
                        {zh ? "作品集 REEL" : "SHOWREEL"}
                      </button>
                      <a
                        href="#services"
                        onClick={(event) => {
                          event.preventDefault();
                          goTo(16.8, "services");
                        }}
                      >
                        {zh ? "方向" : "SERVICES"}
                      </a>
                      <a
                        href="#about"
                        onClick={(event) => {
                          event.preventDefault();
                          goTo(30, "about");
                        }}
                      >
                        {zh ? "关于" : "STUDIO"}
                      </a>
                    </nav>

                    <div className="sr-topbar-right">
                      <div className="sr-mode-switch" role="group" aria-label={zh ? "切换首屏方案" : "Switch hero layout"}>
                        {(["01", "03", "04"] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            className={heroStyle === mode ? "is-active" : undefined}
                            onClick={() => selectHeroStyle(mode)}
                            aria-pressed={heroStyle === mode}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="sr-lang-btn"
                        onClick={() => {
                          setLanguage(zh ? "en" : "zh");
                          setNotice("");
                        }}
                        aria-label={zh ? "Switch to English" : "切换中文"}
                      >
                        {zh ? "EN" : "中文"}
                      </button>
                      <Link href="/contact" className="sr-talk-plain">
                        {zh ? "联系合作" : "CONTACT"}
                        <ArrowUpRight size={13} aria-hidden="true" />
                      </Link>
                    </div>
                  </header>

                  <div className="cs-overlay-stage" data-hovering={hoveredContactSlot !== null}>
                    {/* 01 / FEATURED REEL label & play ring aligned directly over Canvas centerpiece (468,178,576,324) */}
                    <div
                      className={`cs-ov-hero-head${hoveredContactSlot === "hero" ? " is-hovered" : ""}`}
                    >
                      <span>
                        <span className="cs-frame-label-dot" aria-hidden="true" />
                        {zh ? "01 / 精选作品集 REEL" : "01 / FEATURED REEL"}
                      </span>
                      <span>01:47</span>
                    </div>

                    <div
                      className={`cs-ov-hero-hit${hoveredContactSlot === "hero" ? " is-hovered" : ""}`}
                      onMouseEnter={() => setHoveredContactSlot("hero")}
                      onMouseLeave={() => setHoveredContactSlot(null)}
                    >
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
                        <span className="sr-play-ring">
                          <span>{zh ? "播放作品集" : "PLAY REEL"}</span>
                          <Play size={14} fill="currentColor" aria-hidden="true" />
                        </span>
                      </a>
                    </div>

                    {/* 02, 03, 04 Contact Sheet Peripheral Slots */}
                    {CONTACT_SHEET_SLOTS.map((slot) => {
                      const project = projects.find((item) => item.slug === slot.slug);
                      const isHovered = hoveredContactSlot === slot.slug;
                      return (
                        <div
                          key={slot.slug}
                          className={`cs-ov-slot cs-ov-${slot.slotClass}${isHovered ? " is-hovered" : ""}`}
                          onMouseEnter={() => setHoveredContactSlot(slot.slug)}
                          onMouseLeave={() => setHoveredContactSlot(null)}
                        >
                          <div className="cs-frame-label">
                            <span>{slot.index} / {zh ? slot.labelZh : slot.labelEn}</span>
                            <span>{project?.duration || ""}</span>
                          </div>
                          <Link
                            href={`/work/${slot.slug}`}
                            prefetch={false}
                            className="cs-frame-box"
                            aria-label={zh ? `查看作品：${slot.labelZh}` : `View project: ${slot.labelEn}`}
                            onFocus={() => setHoveredContactSlot(slot.slug)}
                            onBlur={() => setHoveredContactSlot(null)}
                          >
                            <img
                              className="cs-frame-still"
                              src={slot.poster}
                              alt={zh ? slot.labelZh : slot.labelEn}
                              width={960}
                              height={540}
                              decoding="async"
                            />
                            {project?.previewVideo ? (
                              <HoverPreviewVideo src={project.previewVideo} active={isHovered} />
                            ) : null}
                            <span className="cs-frame-tag">{zh ? "查看案例 ↗" : "OPEN CASE ↗"}</span>
                          </Link>
                        </div>
                      );
                    })}
                  </div>

                  {/* Bottom Monumental LIUKER Wordmark */}
                  <div className="cs-ov-foot">
                    <div className="cs-ov-meta">
                      <span>
                        {zh
                          ? "独立视觉创作者 · 品牌影片 / AI·CGI / 动态设计"
                          : "DIRECTOR · AI / CGI · MOTION DESIGN — SHANGHAI"}
                      </span>
                      <div className="cs-ov-meta-actions">
                        <Link href="/work">{zh ? `全部 ${projects.length} 件归档 ↗` : `ARCHIVE (${projects.length}) ↗`}</Link>
                        <button type="button" onClick={() => goTo(9.8, "the-frame")}>
                          {zh ? "向下滚动 ↓" : "SCROLL ↓"}
                        </button>
                      </div>
                    </div>
                    <h1 className="sr-only">LIUKER — BEYOND THE FRAME</h1>
                    <ContactSheetWordmark className="cs-wordmark" />
                  </div>
                </>
              ) : (
                <>
                  {/* CONCEPT 04: FULL-BLEED CINEMA MANIFESTO OVERLAY */}
                  <header className="sr-topbar sr-topbar-fb">
                    <button
                      type="button"
                      className="sr-brand"
                      onClick={() => goTo(0, "home")}
                      aria-label={zh ? "回到首页顶部" : "Back to top"}
                    >
                      LIUKER
                    </button>

                    <nav className="sr-nav sr-nav-fb" aria-label={zh ? "主导航" : "Main navigation"}>
                      <Link href="/work">{zh ? "作品" : "WORK"}</Link>
                      <a
                        href="#services"
                        onClick={(event) => {
                          event.preventDefault();
                          goTo(16.8, "services");
                        }}
                      >
                        {zh ? "方向" : "SERVICES"}
                      </a>
                      <a
                        href="#about"
                        onClick={(event) => {
                          event.preventDefault();
                          goTo(30, "about");
                        }}
                      >
                        {zh ? "关于" : "ABOUT"}
                      </a>
                    </nav>

                    <div className="sr-topbar-right">
                      <div className="sr-mode-switch sr-mode-switch-fb" role="group" aria-label={zh ? "切换首屏方案" : "Switch hero layout"}>
                        {(["01", "03", "04"] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            className={heroStyle === mode ? "is-active" : undefined}
                            onClick={() => selectHeroStyle(mode)}
                            aria-pressed={heroStyle === mode}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="sr-lang-btn sr-lang-btn-fb"
                        onClick={() => {
                          setLanguage(zh ? "en" : "zh");
                          setNotice("");
                        }}
                        aria-label={zh ? "Switch to English" : "切换中文"}
                      >
                        {zh ? "EN" : "中文"}
                      </button>
                      <Link href="/contact" className="sr-talk-plain sr-talk-fb">
                        {zh ? "联系合作" : "LET’S TALK"}
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </Link>
                    </div>
                  </header>

                  <div className="fb-manifesto-copy">
                    <h1 className="fb-headline">
                      <span>BEYOND</span>
                      <span>THE FRAME</span>
                    </h1>
                    <p className="fb-subline">
                      {zh
                        ? "独立视觉创作者 — 影像 · AI / CGI · 动态设计"
                        : "INDEPENDENT VISUAL CREATOR — FILM · AI / CGI · MOTION"}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="fb-scroll-cue"
                    onClick={() => goTo(9.8, "the-frame")}
                  >
                    <span>{zh ? "向下滚动" : "SCROLL"}</span>
                    <span aria-hidden="true">↓</span>
                  </button>

                  <a
                    href={SHOWREEL_VIDEO_SRC}
                    className="fb-pip-card fb-pip-desktop"
                    aria-haspopup="dialog"
                    aria-label={zh ? "播放 2026 Showreel 作品集" : "Play 2026 Showreel"}
                    onMouseEnter={() => setPipHovered(true)}
                    onMouseLeave={() => setPipHovered(false)}
                    onFocus={() => setPipHovered(true)}
                    onBlur={() => setPipHovered(false)}
                    onClick={(event) => {
                      event.preventDefault();
                      setShowreel(true);
                    }}
                  >
                    <div className="fb-pip-media">
                      <img
                        src="/motion/assets/ghost-stories.webp"
                        alt=""
                        width={640}
                        height={360}
                        decoding="async"
                      />
                      {pipProject?.previewVideo ? (
                        <HoverPreviewVideo src={pipProject.previewVideo} active={pipHovered} />
                      ) : null}
                      <span className="fb-pip-play" aria-hidden="true">
                        <Play size={17} fill="currentColor" />
                      </span>
                      <span className="fb-pip-track" aria-hidden="true">
                        <span className="fb-pip-played" />
                        <span className="fb-pip-buffered" />
                      </span>
                    </div>
                    <div className="fb-pip-meta">
                      <span>{zh ? "观看作品集" : "WATCH SHOWREEL"}</span>
                      <span>01:47</span>
                    </div>
                  </a>
                </>
              )}
            </div>

            {/* ORIGINAL 38s TIMELINE INTERACTIVE HOTSPOTS (Chapters 03–06) */}
            {canvasHeaderVisible && (
              <nav aria-label={english ? "Primary navigation" : "主导航"}>
                <button type="button" className="motion-hotspot" style={box(52, 24, 175, 52)} onClick={() => goTo(0, "home")} aria-label={english ? "Back to top" : "回到顶部"} />
                <Link prefetch={false} className="motion-hotspot" style={box(646, 32, 92, 38)} href="/work" aria-label={english ? "Work" : "作品"} />
                <a className="motion-hotspot" style={box(756, 32, 108, 38)} href="#about" onClick={(e) => { e.preventDefault(); goTo(30, "about"); }} aria-label={english ? "Studio and about" : "关于我"} />
                <Link prefetch={false} className="motion-hotspot" style={box(1352, 18, 192, 60)} href="/contact" aria-label={english ? "Let's talk" : "联系合作"} />
              </nav>
            )}

            {servicesVisible && (
              <nav aria-label={english ? "Creative services" : "创作方向"}>
                {[
                  { href: "/portfolio/film-post", y: 275, zh: "品牌影片", en: "Brand film" },
                  { href: "/portfolio/aigc", y: 435, zh: "AI / CGI", en: "AI / CGI" },
                  { href: "/work", y: 595, zh: "动态设计", en: "Motion design" },
                ].map((item) => (
                  <Link prefetch={false} key={item.href} className="motion-hotspot" style={box(1120, item.y, 420, 115)} href={item.href} aria-label={english ? item.en : item.zh} />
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
                <a className="motion-hotspot" style={box(65, 688, 540, 62)} href="mailto:541067143@qq.com" aria-label={english ? "Email 541067143@qq.com" : "发送邮件至 541067143@qq.com"} />
                <button type="button" className="motion-hotspot" style={box(65, 755, 370, 55)} onClick={copyWechat} aria-label={english ? "Copy WeChat ID a541067143" : "复制微信号 a541067143"} />
                <a className="motion-hotspot" style={box(1310, 755, 235, 55)} href="tel:+8615072059913" aria-label={english ? "Call 15072059913" : "拨打 15072059913"} />
                <Link prefetch={false} className="motion-hotspot" style={box(1390, 650, 160, 120)} href="/contact" aria-label={english ? "Start a project" : "发起合作需求"} />
              </>
            )}

            {utilitiesVisible && (
              <div className="motion-utilities">
                <button type="button" onClick={() => setShowreel(true)}>{english ? "Play showreel ↗" : "播放作品集 ↗"}</button>
                <button type="button" onClick={() => selectHeroStyle(nextHeroStyle)}>
                  {english ? `Hero ${nextHeroStyle}` : `方案 ${nextHeroStyle}`}
                </button>
                <button type="button" onClick={() => { setLanguage(english ? "zh" : "en"); setNotice(""); }} aria-label={english ? "切换中文" : "Switch to English"}>{english ? "中文" : "EN"}</button>
                <button type="button" onClick={() => setPaused(!paused)} aria-pressed={paused}>{paused ? (english ? "Play motion" : "播放动态") : (english ? "Pause motion" : "暂停动态")}</button>
                <button type="button" onClick={() => { setStaticView(true); scrollTo(0, 0); }}>{english ? "Simple view" : "简洁浏览"}</button>
              </div>
            )}
          </div>

          <nav className="motion-chapters" aria-label={english ? "Jump to a section" : "跳转章节"}>
            {chapters.map((chapter, i) => (
              <a
                key={chapter.hash}
                href={`#${chapter.hash}`}
                aria-label={english ? chapter.en : chapter.zh}
                title={english ? chapter.en : chapter.zh}
                aria-current={i === chapterIndex ? "step" : undefined}
                onClick={(e) => { e.preventDefault(); goTo(chapter.time, chapter.hash); }}
              />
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
