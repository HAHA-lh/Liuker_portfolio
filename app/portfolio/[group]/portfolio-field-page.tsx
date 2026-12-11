"use client";

import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Play, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { RollText } from "../../components/RollText";
import { ScrollReveal } from "../../components/ScrollReveal";
import { SiteHeader } from "../../components/SiteHeader";
import { isImageProject, projects, siteContent, t, type Project } from "../../content";
import { useLanguage } from "../../language";
import { useSoundscape } from "../../soundscape";
import {
  getPortfolioGroup,
  getProjectsForPortfolioGroup,
  portfolioGroups,
  type PortfolioGroupId,
} from "../../portfolio-groups";
import "./portfolio-field.css";

function PortfolioPreviewModal({
  project,
  onClose,
}: {
  project: Project | null;
  onClose: () => void;
}) {
  const { language } = useLanguage();
  const { setMediaDuck } = useSoundscape();
  const zh = language === "zh";
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const activeVideo = Boolean(project && !isImageProject(project));
    setMediaDuck("portfolio-preview-modal", activeVideo);
    return () => setMediaDuck("portfolio-preview-modal", false);
  }, [project, setMediaDuck]);

  useEffect(() => {
    if (!project) return;
    document.body.classList.add("modal-open");

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 30);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKey);
      document.body.classList.remove("modal-open");
    };
  }, [onClose, project]);

  if (!project) return null;

  const stop = (event: MouseEvent<HTMLDivElement>) => event.stopPropagation();
  const imageOnly = isImageProject(project);

  return (
    <div
      className="pf-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="portfolio-field-modal-title"
      onMouseDown={onClose}
    >
      <div className="pf-modal-panel" onMouseDown={stop}>
        <div className="pf-modal-media">
          <button
            ref={closeRef}
            type="button"
            className="pf-modal-close"
            onClick={onClose}
            aria-label={zh ? "关闭预览" : "Close preview"}
          >
            <X size={19} />
          </button>
          {imageOnly ? (
            <img src={project.heroVideo || project.poster} alt={t(project.title, language)} />
          ) : (
            <video src={project.heroVideo} poster={project.poster || undefined} controls autoPlay playsInline preload="metadata" />
          )}
        </div>
        <div className="pf-modal-footer">
          <div>
            <div className="pf-modal-eyebrow">{t(project.category, language)} · {project.year}</div>
            <h2 id="portfolio-field-modal-title" className="pf-modal-title">
              {t(project.title, language)}
            </h2>
          </div>
          <Link className="pf-modal-cta roll-trigger" href={`/work/${project.slug}`}>
            <RollText>
              {zh ? "查看完整案例" : "View case study"}
              <ArrowUpRight size={16} />
            </RollText>
          </Link>
        </div>
      </div>
    </div>
  );
}

export function PortfolioFieldPage({ groupId }: { groupId: PortfolioGroupId }) {
  const { language } = useLanguage();
  const zh = language === "zh";
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const group = getPortfolioGroup(groupId) ?? portfolioGroups[0];
  const groupProjects = getProjectsForPortfolioGroup(group);
  const closeModal = useCallback(() => setActiveProject(null), []);

  const hasImages = groupProjects.some((project) => isImageProject(project));
  const hasVideos = groupProjects.some((project) => !isImageProject(project));
  const countUnit = zh
    ? (hasImages && !hasVideos ? "平面作品" : hasVideos && !hasImages ? "影像作品" : "件作品")
    : (hasImages && !hasVideos ? "Artworks" : hasVideos && !hasImages ? "Video works" : "Works");

  return (
    <main className="editorial-site pf-page">
      <SiteHeader active="work" />

      <section className="pf-hero">
        <div className="pf-breadcrumb">
          <Link href="/">LIUKER</Link>
          <span>/</span>
          <Link href="/work">{zh ? "全部作品" : "Work"}</Link>
          <span>/</span>
          <span>{group.index}</span>
        </div>

        <div className="pf-lead">
          <div>
            <p className="cinema-diode">
              {zh ? "作品方向" : "Discipline"} · {group.index}
            </p>
            <h1>{t(group.title, language)}</h1>
            <p className="pf-description">{t(group.description, language)}</p>
          </div>
          <span className="pf-count">
            {groupProjects.length} / {projects.length} · {countUnit}
          </span>
        </div>
      </section>

      <section className="pf-content" aria-label={t(group.title, language)}>
        <nav className="pf-tabs" aria-label={zh ? "切换作品方向" : "Switch portfolio discipline"}>
          {portfolioGroups.map((item) => (
            <Link
              key={item.id}
              href={`/portfolio/${item.id}`}
              className={`roll-trigger${item.id === group.id ? " is-active" : ""}`}
              aria-current={item.id === group.id ? "page" : undefined}
            >
              <span>{item.index}</span>
              <RollText>{t(item.title, language)}</RollText>
            </Link>
          ))}
        </nav>

        <ScrollReveal>
          <div className="pf-grid">
            {groupProjects.map((project, index) => {
              const imageOnly = isImageProject(project);
              return (
                <article className="pf-card" key={project.slug}>
                  <div className="pf-media" style={{ background: project.visual }}>
                    {project.poster ? (
                      <img src={project.poster} alt={t(project.title, language)} loading="lazy" decoding="async" />
                    ) : null}
                    <div className="pf-card-actions">
                      <button
                        type="button"
                        className="pf-preview-btn roll-trigger"
                        onClick={() => setActiveProject(project)}
                        aria-label={`${imageOnly ? (zh ? "查看大图" : "View image") : (zh ? "快速播放" : "Quick play")}: ${t(project.title, language)}`}
                      >
                        <RollText>
                          {imageOnly ? <ArrowUpRight size={14} /> : <Play size={14} fill="currentColor" />}
                          {imageOnly ? (zh ? "查看大图" : "Preview") : (zh ? "播放" : "Play")}
                        </RollText>
                      </button>
                      <Link
                        className="pf-detail-btn roll-trigger"
                        href={`/work/${project.slug}`}
                        aria-label={`${zh ? "案例详情" : "Case study"}: ${t(project.title, language)}`}
                      >
                        <RollText>
                          {zh ? "详情" : "Details"} <ArrowUpRight size={14} />
                        </RollText>
                      </Link>
                    </div>
                  </div>
                  <div className="pf-card-meta">
                    <h2>
                      <Link href={`/work/${project.slug}`}>{t(project.title, language)}</Link>
                    </h2>
                    <span className="pf-card-sub">{String(index + 1).padStart(2, "0")}</span>
                  </div>
                  <div className="meta-pills">
                    {project.year ? <span className="meta-pill">{project.year}</span> : null}
                    <span className="meta-pill">
                      {imageOnly ? (zh ? "平面设定" : "ARTWORK") : (project.duration || "HD FILM")}
                    </span>
                    <span className="meta-pill is-accent">{t(project.category, language)}</span>
                  </div>
                </article>
              );
            })}
          </div>
        </ScrollReveal>
      </section>

      <footer className="pf-footer">
        <Link href="/work" className="roll-trigger">
          <ArrowLeft size={16} />
          <RollText>{zh ? "返回全部作品" : "Back to all work"}</RollText>
        </Link>
        <span>© {new Date().getFullYear()} {siteContent.name}</span>
      </footer>

      <PortfolioPreviewModal project={activeProject} onClose={closeModal} />
    </main>
  );
}
