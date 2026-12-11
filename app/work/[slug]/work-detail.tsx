"use client";

import { ArrowLeft, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import LazyVideo from "../../components/LazyVideo";
import { RollText } from "../../components/RollText";
import { ScrollReveal } from "../../components/ScrollReveal";
import { SiteHeader } from "../../components/SiteHeader";
import { isImageProject, t, type Project } from "../../content";
import { useLanguage } from "../../language";

export function WorkDetail({ project, nextProject }: { project: Project; nextProject: Project }) {
  const { language } = useLanguage();
  const zh = language === "zh";
  const imageOnly = isImageProject(project);
  const summaryText = t(project.summary, language).trim();
  const roleText = t(project.role, language).trim();
  const storyRows = [
    { key: "concept", label: "01 / CONCEPT", text: t(project.challenge, language).trim() },
    { key: "process", label: "02 / PROCESS", text: t(project.process, language).trim() },
    { key: "result", label: "03 / RESULT", text: t(project.result, language).trim() },
  ].filter((row) => Boolean(row.text));

  return (
    <main className="editorial-site editorial-detail editorial-motion-pages">
      <SiteHeader active="work" />
      <header className="editorial-detail-hero editorial-detail-hero--compact">
        <Link href="/work" className="editorial-back-link roll-trigger">
          <ArrowLeft size={16} />
          <RollText>{zh ? "全部作品" : "All work"}</RollText>
        </Link>
        <div className="editorial-detail-title-row">
          <p className="cinema-diode">
            {`${t(project.category, language)} / ${project.year}`}
          </p>
          <h1>{t(project.title, language)}</h1>
        </div>
      </header>

      <section className="editorial-detail-stage-wrap" aria-label={imageOnly ? (zh ? "作品画面" : "Artwork") : (zh ? "作品影片" : "Project film")}>
        <div className={`editorial-detail-stage${imageOnly ? " is-artwork" : ""}`}>
          {imageOnly ? (
            <img
              src={project.heroVideo || project.poster}
              alt={t(project.title, language)}
              fetchPriority="high"
            />
          ) : (
            <LazyVideo
              src={project.heroVideo}
              poster={project.poster || undefined}
              controls
              playsInline
              preloadWhenVisible="metadata"
              rootMargin="240px 0px"
            />
          )}
        </div>
        <div className="editorial-detail-meta-strip">
          <div className="meta-pills">
            {project.year ? <span className="meta-pill">{project.year}</span> : null}
            <span className="meta-pill">
              {imageOnly ? (zh ? "平面设定" : "ARTWORK") : (project.duration || "HD FILM")}
            </span>
            <span className="meta-pill is-accent">{t(project.category, language)}</span>
          </div>
          <Link className="editorial-meta-cta roll-trigger" href="/contact">
            <RollText>
              {zh ? "咨询同类合作" : "Inquire similar"}
              <ArrowUpRight size={13} aria-hidden="true" />
            </RollText>
          </Link>
        </div>
      </section>

      <section className="editorial-detail-overview" aria-label={zh ? "作品信息" : "Project details"}>
        <ScrollReveal>
          <div className={`editorial-detail-intro${summaryText ? "" : " is-meta-only"}`}>
            {summaryText ? <p>{summaryText}</p> : null}
            <dl>
              {roleText ? (
                <div>
                  <dt>{zh ? "职责" : "Role"}</dt>
                  <dd>{roleText}</dd>
                </div>
              ) : null}
              <div>
                <dt>{zh ? "类别" : "Category"}</dt>
                <dd>{t(project.category, language)}</dd>
              </div>
              <div>
                <dt>{imageOnly ? (zh ? "形式" : "Format") : (zh ? "时长" : "Runtime")}</dt>
                <dd>{imageOnly ? (zh ? "平面设定 / 视觉概念" : "Still / Concept Artwork") : (project.duration || "—")}</dd>
              </div>
              {project.year ? (
                <div>
                  <dt>{zh ? "年份" : "Year"}</dt>
                  <dd>{project.year}</dd>
                </div>
              ) : null}
              {project.tools.length > 0 ? (
                <div>
                  <dt>{zh ? "工具" : "Tools"}</dt>
                  <dd>{project.tools.join(" / ")}</dd>
                </div>
              ) : null}
            </dl>
          </div>
        </ScrollReveal>
      </section>

      {storyRows.length > 0 ? (
        <section className="editorial-detail-story">
          {storyRows.map((row, idx) => (
            <ScrollReveal key={row.key} delay={idx * 70}>
              <div className="editorial-detail-story-row">
                <span>{row.label}</span>
                <p>{row.text}</p>
              </div>
            </ScrollReveal>
          ))}
        </section>
      ) : null}

      <section className="editorial-closing-wrap">
        <ScrollReveal>
          <div className="editorial-closing-card editorial-closing-card--compact">
            <div className="editorial-closing-top">
              <span>03</span>
              <p className="cinema-diode">{zh ? "项目合作" : "WORK TOGETHER"}</p>
              <span>03</span>
            </div>
            <h2 className="editorial-closing-title">
              {zh ? (
                <>
                  <span className="closing-muted">有类似的品牌影片、商业广告</span>
                  <br />
                  或 AI/CGI 想法<span className="closing-dot">？</span>
                </>
              ) : (
                <>
                  <span className="closing-muted">Have a similar film, commercial</span>
                  <br />
                  or AI/CGI brief<span className="closing-dot">?</span>
                </>
              )}
            </h2>
            <div className="editorial-closing-actions">
              <Link className="editorial-closing-primary roll-trigger" href="/contact">
                <RollText>
                  {zh ? "发起合作沟通" : "Start a conversation"}
                  <ArrowUpRight size={16} aria-hidden="true" />
                </RollText>
              </Link>
              <Link className="editorial-closing-secondary roll-trigger" href="/work">
                <RollText>{zh ? "浏览更多作品" : "More works"}</RollText>
              </Link>
            </div>
          </div>
        </ScrollReveal>
      </section>

      <Link className="editorial-next-project" href={`/work/${nextProject.slug}`}>
        <span>{zh ? "下一个作品" : "Next project"}</span>
        <strong>{t(nextProject.title, language)}</strong>
        <ArrowUpRight size={54} strokeWidth={1.1} />
      </Link>
    </main>
  );
}
