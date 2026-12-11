"use client";

import { ArrowUpRight, Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { projects, siteContent, t, type Project } from "../content";
import { SHOWREEL_VIDEO_SRC } from "../hero-media";
import { useLanguage } from "../language";
import { playExclusivePreview, releaseExclusivePreview } from "../media-runtime";
import { RollText } from "./RollText";
import { ScrollReveal } from "./ScrollReveal";
import { SoundToggle } from "./SoundToggle";

export const SCREENING_INDEX_ITEMS = [
  { index: "01", slug: "afterglow", asset: "ballantines", zh: "百龄坛", en: "BALLANTINE'S", duration: "0:31" },
  { index: "02", slug: "outline-of-wind", asset: "vw-cc", zh: "大众 CC", en: "VOLKSWAGEN CC", duration: "1:42" },
  { index: "03", slug: "orbital-form", asset: "honor", zh: "华为荣耀", en: "HONOR", duration: "1:56" },
  { index: "04", slug: "ancient-time-travel-ghost-stories", asset: "ghost-stories", zh: "古代穿越怪谈", en: "GHOST STORIES", duration: "1:46" },
] as const;

export const SELECTED_GALLERY_ITEMS = [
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

function HoverPreviewVideo({ src, active }: { src: string; active: boolean }) {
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

  return (
    <video
      ref={ref}
      className={`cs-frame-preview${active && playing ? " is-visible" : ""}`}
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
  const title = zh ? project.title.zh : project.title.en;
  const category = zh ? project.category.zh : project.category.en;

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
        <img src={cover} alt={title} width={960} height={540} loading="lazy" decoding="async" />
        {project.previewVideo ? <HoverPreviewVideo src={project.previewVideo} active={hovered} /> : null}
        {project.duration ? <span className="cs-work-card-duration">{project.duration}</span> : null}
      </div>
      <div className="cs-work-card-meta">
        <div className="cs-work-card-title">
          <span className="cs-work-card-num">{String(index + 1).padStart(2, "0")}</span>
          <h3>{title}</h3>
        </div>
        <span className="cs-work-card-sub">
          {category} · {project.year}
        </span>
      </div>
    </Link>
  );
}

export function HomeStaticFallback({
  onOpenShowreel,
  onCopyWechat,
  canEnableMotion,
  onEnableMotion,
}: {
  onOpenShowreel: () => void;
  onCopyWechat: () => void;
  canEnableMotion: boolean;
  onEnableMotion: () => void;
}) {
  const { language, setLanguage } = useLanguage();
  const zh = language === "zh";

  return (
    <div className="cs-home" id="motion-static-top">
      <header className="cs-topbar">
        <Link href="/" className="cs-brand" aria-label={zh ? "LIUKER 首页" : "LIUKER home"}>
          LIUKER<span className="cs-brand-dot" aria-hidden="true">.</span>
        </Link>

        <nav className="cs-nav" aria-label={zh ? "主导航" : "Main navigation"}>
          <Link href="/work" className="roll-trigger"><RollText>{zh ? "作品" : "WORK"}</RollText></Link>
          <a href="#about" className="roll-trigger"><RollText>{zh ? "关于" : "STUDIO"}</RollText></a>
          <button type="button" className="roll-trigger" onClick={onOpenShowreel} aria-haspopup="dialog">
            <RollText>{zh ? "作品集" : "REEL"}</RollText>
          </button>
        </nav>

        <div className="cs-topbar-right">
          <SoundToggle variant="hero" />
          <button
            type="button"
            className="cs-lang-btn roll-trigger"
            onClick={() => setLanguage(zh ? "en" : "zh")}
            aria-label={zh ? "Switch to English" : "切换中文"}
          >
            <RollText>{zh ? "EN" : "中文"}</RollText>
          </button>
          <Link href="/contact" className="cs-contact-pill roll-trigger">
            <RollText>
              {zh ? "联系合作" : "LET’S TALK"}
              <ArrowUpRight size={13} aria-hidden="true" />
            </RollText>
          </Link>
        </div>
      </header>

      <section className="cs-static-screening" aria-label={zh ? "瑞士影院暗室首屏" : "Digital screening room"}>
        <div className="cs-static-screening-grid">
          <div className="cs-static-screening-copy">
            <p className="cs-screening-eyebrow cinema-diode">
              {zh ? "独立视觉创作者" : "INDEPENDENT VISUAL CREATOR"}
            </p>
            <h1 className="cs-screening-title">
              BEYOND<br />THE FRAME
            </h1>
            <p className="cs-screening-sub">
              {zh ? "影像 · AI / CGI · 动态导演" : "Film · AI / CGI · Motion Direction"}
            </p>
          </div>

          <div className="cs-static-screening-frame">
            <div className="cs-rec-badge" aria-hidden="true">
              <span className="cs-rec-dot" />
              <span>REC 24FPS</span>
              <span>00:01:47</span>
            </div>
            <img
              src="/motion/assets/hero.webp"
              alt={zh ? "LIUKER 2026 作品集主角画面" : "LIUKER 2026 featured showreel frame"}
              width={1600}
              height={900}
              fetchPriority="high"
            />
            <div className="cs-static-frame-veil" aria-hidden="true" />
            <a
              href={SHOWREEL_VIDEO_SRC}
              className="cs-play-trigger"
              aria-haspopup="dialog"
              aria-label={zh ? "播放 2026 Showreel 作品集" : "Play 2026 Showreel"}
              onClick={(event) => {
                event.preventDefault();
                onOpenShowreel();
              }}
            >
              <span className="cs-play-dock">
                <span className="cs-play-disc" aria-hidden="true">
                  <Play size={13} fill="currentColor" strokeWidth={0} />
                </span>
                <span className="cs-play-copy">
                  <strong>{zh ? "播放作品集" : "PLAY SHOWREEL"}</strong>
                  <small>2026 REEL · 01:47</small>
                </span>
                <ArrowUpRight className="cs-play-arrow" size={14} aria-hidden="true" />
              </span>
            </a>
          </div>
        </div>

        <div className="cs-static-screening-index">
          <div className="cs-static-index-links">
            {SCREENING_INDEX_ITEMS.map((item) => (
              <Link key={item.slug} href={`/work/${item.slug}`} prefetch={false} className="cs-static-index-item">
                <span>{item.index}</span>
                <strong>{zh ? item.zh : item.en}</strong>
              </Link>
            ))}
          </div>
          <a href="#project-field" className="cs-static-scroll-link">
            {zh ? "向下浏览 ↓" : "SCROLL ↓"}
          </a>
        </div>
      </section>

      <section className="cs-section" id="project-field" aria-labelledby="selected-work-heading">
        <ScrollReveal>
          <div className="cs-sec-head">
            <div>
              <p className="cs-eyebrow cinema-diode"><strong>02</strong> / {zh ? "精选作品" : "SELECTED WORK"}</p>
              <h2 id="selected-work-heading">
                {zh ? (
                  <>
                    不同的世界，<span className="duo-muted">同一种好奇心。</span>
                  </>
                ) : (
                  <>
                    Different worlds, <span className="duo-muted">one curiosity.</span>
                  </>
                )}
              </h2>
            </div>
            <Link href="/work" className="cs-outline-cta roll-trigger">
              <RollText>
                {zh ? `浏览全部 ${projects.length} 件作品` : `View all ${projects.length} works`}
                <ArrowUpRight size={14} aria-hidden="true" />
              </RollText>
            </Link>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={70}>
          <div className="cs-work-grid">
            {SELECTED_GALLERY_ITEMS.map(({ project, cover }, index) => (
              <SelectedWorkCard key={project.slug} project={project} cover={cover} index={index} zh={zh} />
            ))}
          </div>
        </ScrollReveal>

        <div className="cs-work-foot">
          <Link href="/work" className="cs-outline-cta roll-trigger">
            <RollText>
              {zh ? "进入完整作品索引" : "Explore full archive"}
              <ArrowUpRight size={14} aria-hidden="true" />
            </RollText>
          </Link>
        </div>
      </section>

      <section className="cs-section" id="services" aria-labelledby="services-heading">
        <ScrollReveal>
          <div className="cs-sec-head">
            <div>
              <p className="cs-eyebrow cinema-diode"><strong>03</strong> / {zh ? "创作方向" : "DISCIPLINES"}</p>
              <h2 id="services-heading">
                {zh ? (
                  <>
                    <span className="duo-muted">从想法</span>到每一帧。
                  </>
                ) : (
                  <>
                    <span className="duo-muted">From idea</span> to final frame.
                  </>
                )}
              </h2>
            </div>
            <p className="cs-sec-note">
              {zh
                ? "围绕品牌目标与视觉辨识度，兼顾传统商业影视工业标准与新一代 AI / CGI 制作管线。"
                : "Combining commercial film craft with next-generation AI / CGI pipelines from treatment to delivery."}
            </p>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={70}>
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
        </ScrollReveal>
      </section>

      <section className="cs-section" id="about" aria-labelledby="about-heading">
        <ScrollReveal>
          <div className="cs-about-grid">
            <div>
              <p className="cs-eyebrow cinema-diode"><strong>04</strong> / {zh ? "关于创作者" : "THE CREATOR"}</p>
              <h2 id="about-heading" className="cs-about-statement">
                {zh ? (
                  <>
                    用视觉讲述真实且有张力的故事，
                    <span className="duo-muted">连接品牌、角色与更大的世界。</span>
                  </>
                ) : (
                  <>
                    Crafting moving images that connect{" "}
                    <span className="duo-muted">brands, characters and imagined worlds.</span>
                  </>
                )}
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
        </ScrollReveal>
      </section>

      <footer className="cs-contact-band" id="contact" aria-labelledby="contact-heading">
        <ScrollReveal>
          <div className="cs-contact-sheet">
            <div className="cs-sheet-head">
              <span>05</span>
              <p className="cs-sheet-diode cinema-diode">{zh ? "联系合作" : "START SOMETHING"}</p>
              <span>05</span>
            </div>
            <h2 id="contact-heading" className="cs-contact-title">
              <span className="cs-contact-muted">LET&apos;S MAKE</span>
              <br />
              THE NEXT FRAME<span className="cs-contact-dot">.</span>
            </h2>

            <div className="cs-contact-row">
              <div className="cs-contact-channels">
                <a className="cs-channel" href="mailto:541067143@qq.com">
                  <small>EMAIL</small>
                  <strong>541067143@qq.com</strong>
                </a>
                <button type="button" className="cs-channel" onClick={onCopyWechat}>
                  <small>{zh ? "WECHAT（点击复制）" : "WECHAT (CLICK TO COPY)"}</small>
                  <strong>a541067143</strong>
                </button>
                <a className="cs-channel" href="tel:+8615072059913">
                  <small>PHONE</small>
                  <strong>+86 150 7205 9913</strong>
                </a>
              </div>

              <Link href="/contact" className="cs-solid-cta roll-trigger">
                <RollText>
                  {zh ? "填写合作需求单" : "Start a project brief"}
                  <ArrowUpRight size={17} aria-hidden="true" />
                </RollText>
              </Link>
            </div>

            <div className="cs-footer-bar">
              <span>LIUKER © {new Date().getFullYear()} — BEYOND THE FRAME.</span>
              <div className="cs-footer-actions">
                <button type="button" className="roll-trigger" onClick={onOpenShowreel}>
                  <RollText>{zh ? "播放作品集 ↗" : "PLAY SHOWREEL ↗"}</RollText>
                </button>
                {canEnableMotion ? (
                  <button type="button" className="roll-trigger" onClick={onEnableMotion}>
                    <RollText>{zh ? "恢复动态体验" : "Animated view"}</RollText>
                  </button>
                ) : null}
                <a href="#motion-static-top" className="roll-trigger">
                  <RollText>{zh ? "返回顶部 ↑" : "TOP ↑"}</RollText>
                </a>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </footer>
    </div>
  );
}
