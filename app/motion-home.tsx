"use client";

import "@fontsource/kanit/400.css";
import "@fontsource/kanit/500.css";
import "@fontsource/kanit/600.css";
import "@fontsource/kanit/700.css";
import { ArrowUpRight, Play } from "lucide-react";
import Link from "next/link";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { ContactSheetWordmark } from "./components/ContactSheetWordmark";
import { projects, siteContent, t, type Project } from "./content";
import { MEDIA_PRIORITY, SHOWREEL_VIDEO_SRC, unlockMediaPriority } from "./hero-media";
import { useLanguage } from "./language";
import { mediaUrl } from "./media-delivery";
import { playExclusivePreview, releaseExclusivePreview } from "./media-runtime";
import "./motion-home.css";

const ShowreelDialog = lazy(() => import("./components/ShowreelDialog").then((m) => ({ default: m.ShowreelDialog })));
const HERO_MOTION_SRC = mediaUrl("/media/motion/hero-paper-20261114.mp4?v=paper01", "hero");

const CONTACT_SHEET_SLOTS = [
  {
    slotClass: "cs-slot-bl",
    index: "02",
    slug: "outline-of-wind",
    poster: "/motion/assets/vw-cc.webp",
    labelZh: "大众 CC",
    labelEn: "VW CC",
    depth: 0.7,
  },
  {
    slotClass: "cs-slot-tr",
    index: "03",
    slug: "ancient-time-travel-ghost-stories",
    poster: "/motion/assets/ghost-stories.webp",
    labelZh: "古代穿越怪谈",
    labelEn: "GHOST STORIES",
    depth: -0.8,
  },
  {
    slotClass: "cs-slot-br",
    index: "04",
    slug: "quiet-tides",
    poster: "/motion/assets/broadcast.webp",
    labelZh: "播 BO",
    labelEn: "BO — BRAND FILM",
    depth: 0.9,
  },
] as const;

const SELECTED_GALLERY_ITEMS = [
  { slug: "afterglow", cover: "/motion/assets/ballantines.webp" },
  { slug: "outline-of-wind", cover: "/motion/assets/vw-cc.webp" },
  { slug: "ancient-time-travel-ghost-stories", cover: "/motion/assets/ghost-stories.webp" },
  { slug: "orbital-form", cover: "/motion/assets/honor.webp" },
  { slug: "quiet-tides", cover: "/motion/assets/broadcast.webp" },
  { slug: "silent-ad", cover: "/motion/assets/character.webp" },
  { slug: "project-2026-08-31-02", cover: "/motion/assets/shanhaijing.webp" },
  { slug: "kinetic-type", cover: "/motion/assets/how.webp" },
].flatMap((entry) => {
  const project = projects.find((item) => item.slug === entry.slug);
  return project ? [{ project, cover: entry.cover }] : [];
});

const DISCIPLINES = [
  {
    index: "01",
    href: "/portfolio/film-post",
    zh: "品牌影片",
    en: "Brand Films",
    noteZh: "从创意概念、视觉分镜到剪辑调色，为品牌构建有辨识度与记忆点的影像叙事。",
    noteEn: "From concept and visual treatments to edit and grade — shaping unmistakable brand stories.",
  },
  {
    index: "02",
    href: "/portfolio/commercial",
    zh: "商业广告",
    en: "Commercials",
    noteZh: "服务汽车、酒饮、数码与消费品牌，高节奏完成商业视觉表达与多平台成片交付。",
    noteEn: "High-impact commercial production across automotive, spirits, consumer tech and lifestyle.",
  },
  {
    index: "03",
    href: "/portfolio/aigc",
    zh: "AI / CGI 数字内容",
    en: "AI / CGI & Worlds",
    noteZh: "融合 AI 影像管线、三维渲染与合成，拓展实拍之外的角色世界观与超现实视觉体验。",
    noteEn: "Blending AI cinema pipelines, 3D rendering and compositing to craft worlds beyond live action.",
  },
  {
    index: "04",
    href: "/portfolio/live-gifts",
    zh: "动态设计与商业礼物",
    en: "Motion & Live Gifts",
    noteZh: "以节奏、造型与粒子特效打造高互动价值动态视觉、直播商业礼物及角色概念资产。",
    noteEn: "Rhythm-driven motion graphics, commercial live-stream gifts and visual character assets.",
  },
];

const CLIENTS = ["BMW", "BALLANTINE'S", "HONOR", "MERCEDES-BENZ SMART", "VOLKSWAGEN", "PHILIPS", "LUX", "TWININGS"];

function HoverPreviewVideo({
  src,
  active,
  className = "cs-frame-preview",
}: {
  src: string;
  active: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video || !src) return;
    if (!active) {
      releaseExclusivePreview(video);
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!video.getAttribute("src")) {
      video.src = src;
      video.load();
    }
    void playExclusivePreview(video);
  }, [active, src]);

  useEffect(() => {
    const video = ref.current;
    return () => {
      if (video) releaseExclusivePreview(video);
    };
  }, []);

  if (!src) return null;

  return (
    <video
      ref={ref}
      className={`${className}${active && playing ? " is-visible" : ""}`}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      onPlaying={() => setPlaying(true)}
      onPause={() => setPlaying(false)}
    />
  );
}

function SelectedWorkCard({
  project,
  cover,
  index,
  zh,
}: {
  project: Project;
  cover: string;
  index: number;
  zh: boolean;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <Link
      href={`/work/${project.slug}`}
      prefetch={false}
      className="cs-work-card"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
    >
      <div className="cs-work-card-media">
        <img src={cover} alt={t(project.title, zh ? "zh" : "en")} loading="lazy" decoding="async" />
        <HoverPreviewVideo src={project.previewVideo} active={hovered} />
        {project.duration ? <span className="cs-work-card-duration">{project.duration}</span> : null}
      </div>
      <div className="cs-work-card-meta">
        <div className="cs-work-card-title">
          <span className="cs-work-card-num">{String(index + 1).padStart(2, "0")}</span>
          <h3>{t(project.title, zh ? "zh" : "en")}</h3>
        </div>
        <span className="cs-work-card-sub">
          {t(project.category, zh ? "zh" : "en")} · {project.year}
        </span>
      </div>
    </Link>
  );
}

export function MotionHome() {
  const { language, setLanguage } = useLanguage();
  const zh = language === "zh";

  const heroVideoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [desktopLive, setDesktopLive] = useState(false);
  const [heroVideoPlaying, setHeroVideoPlaying] = useState(false);
  const [hoveredSlot, setHoveredSlot] = useState<string | null>(null);
  const [showreel, setShowreel] = useState(false);
  const [notice, setNotice] = useState("");
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const closeReel = useCallback(() => setShowreel(false), []);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setDesktopLive(desktop.matches && !reduce.matches);
    update();
    desktop.addEventListener("change", update);
    reduce.addEventListener("change", update);
    document.documentElement.dataset.siteReady = "true";
    document.dispatchEvent(new Event("liuker:site-ready"));
    unlockMediaPriority(MEDIA_PRIORITY.archive);
    return () => {
      desktop.removeEventListener("change", update);
      reduce.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    const video = heroVideoRef.current;
    if (!video) return;
    if (!desktopLive || showreel) {
      video.pause();
      return;
    }

    let visible = true;
    const syncPlayback = () => {
      if (visible && !document.hidden && !showreel) {
        if (!video.getAttribute("src")) {
          video.src = HERO_MOTION_SRC;
          video.load();
        }
        video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        syncPlayback();
      },
      { threshold: 0.05 },
    );
    observer.observe(video);
    document.addEventListener("visibilitychange", syncPlayback);
    syncPlayback();

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncPlayback);
      video.pause();
    };
  }, [desktopLive, showreel]);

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
    window.addEventListener("keydown", trap);
    return () => {
      window.removeEventListener("keydown", trap);
      previous?.focus();
    };
  }, [showreel]);

  useEffect(() => () => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
  }, []);

  const onStageMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!desktopLive || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({ x: nx, y: ny });
  };

  const copyWechat = async () => {
    try {
      await navigator.clipboard.writeText("a541067143");
      setNotice(zh ? "微信号已复制：a541067143" : "WeChat ID copied: a541067143");
    } catch {
      setNotice("WeChat: a541067143");
    }
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 3200);
  };

  return (
    <main className="cs-home" id="home" data-release="contact-sheet-20261210">
      <a className="cs-skip" href="#project-field">
        {zh ? "跳转至精选作品" : "Skip to selected work"}
      </a>

      <header className="cs-topbar">
        <Link href="/" className="cs-brand" aria-label={zh ? "LIUKER 首页" : "LIUKER home"}>
          LIUKER<span className="cs-brand-dot" aria-hidden="true">.</span>
        </Link>

        <nav className="cs-nav" aria-label={zh ? "主导航" : "Main navigation"}>
          <Link href="/work">{zh ? "作品索引" : "INDEX"}</Link>
          <button type="button" onClick={() => setShowreel(true)} aria-haspopup="dialog">
            {zh ? "作品集 REEL" : "SHOWREEL"}
          </button>
          <a href="#services">{zh ? "方向" : "SERVICES"}</a>
          <a href="#about">{zh ? "关于" : "STUDIO"}</a>
        </nav>

        <div className="cs-topbar-right">
          <button
            type="button"
            className="cs-lang-btn"
            onClick={() => {
              setLanguage(zh ? "en" : "zh");
              setNotice("");
            }}
            aria-label={zh ? "Switch to English" : "切换中文"}
          >
            {zh ? "EN" : "中文"}
          </button>
          <Link href="/contact" className="cs-contact-link">
            {zh ? "联系合作" : "CONTACT"}
            <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* HERO: KINETIC DIRECTOR'S CONTACT SHEET */}
      <section className="cs-hero" aria-label={zh ? "导演审片台" : "Director's contact sheet"}>
        <div
          ref={stageRef}
          className="cs-stage"
          data-hovering={hoveredSlot !== null}
          onMouseMove={onStageMove}
          onMouseLeave={() => {
            setHoveredSlot(null);
            setTilt({ x: 0, y: 0 });
          }}
        >
          {/* 01 / FEATURED REEL (Centerpiece) */}
          <div
            className={`cs-frame-slot cs-slot-hero${hoveredSlot === "hero" ? " is-hovered" : ""}`}
            style={desktopLive ? { transform: `translate3d(${(tilt.x * -5).toFixed(1)}px, ${(tilt.y * -4).toFixed(1)}px, 0)` } : undefined}
            onMouseEnter={() => setHoveredSlot("hero")}
            onMouseLeave={() => setHoveredSlot(null)}
          >
            <div className="cs-frame-label">
              <span>
                <span className="cs-frame-label-dot" aria-hidden="true" />
                {zh ? "01 / 精选作品集 REEL" : "01 / FEATURED REEL"}
              </span>
              <span>01:47</span>
            </div>
            <div className="cs-frame-box">
              <div className="cs-frame-inner">
                <img
                  className="cs-frame-still"
                  src="/motion/assets/hero.webp"
                  alt={zh ? "LIUKER 2026 作品集主角画面" : "LIUKER 2026 featured showreel frame"}
                  width={1600}
                  height={900}
                  fetchPriority="high"
                />
                {desktopLive ? (
                  <video
                    ref={heroVideoRef}
                    className={`cs-frame-preview${heroVideoPlaying ? " is-visible" : ""}`}
                    poster="/motion/assets/hero.webp"
                    muted
                    loop
                    playsInline
                    preload="none"
                    aria-hidden="true"
                    onPlaying={() => setHeroVideoPlaying(true)}
                  />
                ) : null}
                <a
                  href={SHOWREEL_VIDEO_SRC}
                  className="cs-play-trigger"
                  aria-haspopup="dialog"
                  aria-label={zh ? "播放 2026 Showreel 作品集" : "Play 2026 Showreel"}
                  onClick={(event) => {
                    event.preventDefault();
                    setShowreel(true);
                  }}
                >
                  <span className="cs-play-ring">
                    <span>{zh ? "播放作品集" : "PLAY REEL"}</span>
                    <Play size={13} fill="currentColor" aria-hidden="true" />
                  </span>
                </a>
              </div>
            </div>
          </div>

          {/* 02, 03, 04 / Surrounding Contact Sheet Stills with Live 8s Hover Previews */}
          {CONTACT_SHEET_SLOTS.map((slot) => {
            const project = projects.find((item) => item.slug === slot.slug);
            const isHovered = hoveredSlot === slot.slug;
            return (
              <div
                key={slot.slug}
                className={`cs-frame-slot ${slot.slotClass}${isHovered ? " is-hovered" : ""}`}
                style={
                  desktopLive
                    ? {
                        transform: `translate3d(${(tilt.x * 8 * slot.depth).toFixed(1)}px, ${(tilt.y * 6 * slot.depth).toFixed(1)}px, 0)`,
                      }
                    : undefined
                }
                onMouseEnter={() => setHoveredSlot(slot.slug)}
                onMouseLeave={() => setHoveredSlot(null)}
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
                  onFocus={() => setHoveredSlot(slot.slug)}
                  onBlur={() => setHoveredSlot(null)}
                >
                  <img
                    className="cs-frame-still"
                    src={slot.poster}
                    alt={zh ? slot.labelZh : slot.labelEn}
                    width={960}
                    height={540}
                    decoding="async"
                  />
                  {desktopLive && project?.previewVideo ? (
                    <HoverPreviewVideo src={project.previewVideo} active={isHovered} />
                  ) : null}
                  <span className="cs-frame-tag">{zh ? "查看案例 ↗" : "OPEN CASE ↗"}</span>
                </Link>
              </div>
            );
          })}
        </div>

        <div className="cs-hero-foot">
          <div className="cs-hero-meta">
            <span>
              {zh
                ? "独立视觉创作者 · 品牌影片 / AI·CGI / 动态设计"
                : "DIRECTOR · AI / CGI · MOTION DESIGN — SHANGHAI"}
            </span>
            <div className="cs-hero-meta-actions">
              <Link href="/work">{zh ? `全部 ${projects.length} 件归档 ↗` : `ARCHIVE (${projects.length}) ↗`}</Link>
              <a href="#project-field">{zh ? "向下浏览 ↓" : "SCROLL ↓"}</a>
            </div>
          </div>
          <h1 className="sr-only">LIUKER — BEYOND THE FRAME</h1>
          <ContactSheetWordmark className="cs-wordmark" />
        </div>
      </section>

      {/* SECTION 02: SELECTED WORK */}
      <section className="cs-section" id="project-field" aria-labelledby="selected-work-heading">
        <div className="cs-sec-head">
          <div>
            <p className="cs-eyebrow"><strong>02</strong> / {zh ? "精选作品" : "SELECTED WORK"}</p>
            <h2 id="selected-work-heading">{zh ? "不同的世界，同一种好奇心。" : "Selected Frames."}</h2>
          </div>
          <Link href="/work" className="cs-outline-cta">
            {zh ? `浏览全部 ${projects.length} 件作品` : `View all ${projects.length} works`}
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>

        <div className="cs-work-grid">
          {SELECTED_GALLERY_ITEMS.map(({ project, cover }, index) => (
            <SelectedWorkCard key={project.slug} project={project} cover={cover} index={index} zh={zh} />
          ))}
        </div>

        <div className="cs-work-foot">
          <Link href="/work" className="cs-outline-cta">
            {zh ? "进入完整作品索引" : "Explore full archive"}
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* SECTION 03: DISCIPLINES / SERVICES */}
      <section className="cs-section" id="services" aria-labelledby="services-heading">
        <div className="cs-sec-head">
          <div>
            <p className="cs-eyebrow"><strong>03</strong> / {zh ? "创作方向" : "DISCIPLINES"}</p>
            <h2 id="services-heading">{zh ? "从想法到每一帧。" : "From idea to final frame."}</h2>
          </div>
          <p className="cs-sec-note">
            {zh
              ? "围绕品牌目标与视觉辨识度，兼顾传统商业影视工业标准与新一代 AI / CGI 制作管线。"
              : "Combining commercial film craft with next-generation AI / CGI pipelines from treatment to delivery."}
          </p>
        </div>

        <div className="cs-discipline-list">
          {DISCIPLINES.map((item) => (
            <Link key={item.index} href={item.href} prefetch={false} className="cs-discipline-row">
              <span className="cs-discipline-idx">{item.index}</span>
              <h3>{zh ? item.zh : item.en}</h3>
              <p>{zh ? item.noteZh : item.noteEn}</p>
              <span className="cs-discipline-arrow" aria-hidden="true">↗</span>
            </Link>
          ))}
        </div>
      </section>

      {/* SECTION 04: ABOUT & EXPERIENCE */}
      <section className="cs-section" id="about" aria-labelledby="about-heading">
        <div className="cs-about-grid">
          <div>
            <p className="cs-eyebrow"><strong>04</strong> / {zh ? "关于创作者" : "THE CREATOR"}</p>
            <h2 id="about-heading" className="cs-about-statement">
              {zh
                ? "用视觉讲述真实且有张力的故事，连接品牌、角色与更大的世界。"
                : "Crafting moving images that connect brands, characters and imagined worlds."}
            </h2>
            <p className="cs-about-sub">{t(siteContent.about, language)}</p>

            <div className="cs-clients">
              <p className="cs-clients-label">{zh ? "服务与合作过的代表品牌" : "SELECTED CLIENTS & BRANDS"}</p>
              <div className="cs-clients-list">
                {CLIENTS.map((brand) => (
                  <span key={brand}>{brand}</span>
                ))}
              </div>
            </div>

            <div className="cs-exp-list" id="experience">
              {siteContent.experience.map((item) => (
                <article className="cs-exp-item" key={item.year}>
                  <span className="cs-exp-year">{item.year}</span>
                  <div>
                    <h4>{t(item.title, language)}</h4>
                    <p>{t(item.note, language)}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <figure className="cs-portrait">
            <img
              src="/motion/assets/avatar.webp"
              alt={zh ? "LIUKER 创作者肖像" : "LIUKER creator portrait"}
              width={720}
              height={900}
              loading="lazy"
              decoding="async"
            />
            <figcaption>
              <span>LIUKER</span>
              <span>ALWAYS CURIOUS.</span>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* SECTION 05: CONTACT FINALE */}
      <footer className="cs-contact-band" id="contact" aria-labelledby="contact-heading">
        <p className="cs-eyebrow"><strong>05</strong> / {zh ? "联系合作" : "START SOMETHING"}</p>
        <h2 id="contact-heading" className="cs-contact-title">
          LET&apos;S MAKE<br />
          THE NEXT <span>FRAME.</span>
        </h2>

        <div className="cs-contact-row">
          <div className="cs-contact-channels">
            <a className="cs-channel" href="mailto:541067143@qq.com">
              <small>EMAIL</small>
              <strong>541067143@qq.com</strong>
            </a>
            <button type="button" className="cs-channel" onClick={copyWechat}>
              <small>{zh ? "WECHAT（点击复制）" : "WECHAT (CLICK TO COPY)"}</small>
              <strong>a541067143</strong>
            </button>
            <a className="cs-channel" href="tel:+8615072059913">
              <small>PHONE</small>
              <strong>+86 150 7205 9913</strong>
            </a>
          </div>

          <Link href="/contact" className="cs-solid-cta">
            {zh ? "填写合作需求单" : "Start a project brief"}
            <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </div>

        <div className="cs-footer-bar">
          <span>LIUKER © {new Date().getFullYear()} — BEYOND THE FRAME.</span>
          <div className="cs-footer-actions">
            <button type="button" onClick={() => setShowreel(true)}>
              {zh ? "播放作品集 ↗" : "PLAY SHOWREEL ↗"}
            </button>
            <a href="#home">{zh ? "返回顶部 ↑" : "TOP ↑"}</a>
          </div>
        </div>
      </footer>

      {notice ? <div className="cs-notice" role="status">{notice}</div> : null}
      {showreel ? (
        <Suspense fallback={<div className="cs-notice" role="status">{zh ? "正在打开作品集…" : "Opening showreel…"}</div>}>
          <ShowreelDialog open onClose={closeReel} />
        </Suspense>
      ) : null}
    </main>
  );
}
