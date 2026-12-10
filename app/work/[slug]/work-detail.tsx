"use client";

import { ArrowLeft, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import LazyVideo from "../../components/LazyVideo";
import { EditorialHeader } from "../../components/EditorialHeader";
import { SplitLineReveal } from "../../components/EditorialMotion";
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
      <EditorialHeader />
      <header className="editorial-detail-hero editorial-detail-hero--compact">
        <Link href="/work" className="editorial-back-link">
          <ArrowLeft size={17} /> <span>{zh ? "全部作品" : "All work"}</span>
        </Link>
        <div className="editorial-detail-title-row">
          <p className="editorial-overline">
            {`${t(project.category, language)} / ${project.year}${imageOnly ? (zh ? " · 平面概念" : " · Artwork") : project.duration ? ` · ${project.duration}` : ""}`}
          </p>
          <h1><SplitLineReveal>{t(project.title, language)}</SplitLineReveal></h1>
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
      </section>

      <section className="editorial-detail-overview" aria-label={zh ? "作品信息" : "Project details"}>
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
      </section>

      {storyRows.length > 0 ? (
        <section className="editorial-detail-story">
          {storyRows.map((row) => (
            <div className="editorial-detail-story-row" key={row.key}>
              <span>{row.label}</span>
              <p>{row.text}</p>
            </div>
          ))}
        </section>
      ) : null}

      <section className="editorial-detail-inquiry">
        <div>
          <p className="editorial-overline">{zh ? "项目合作" : "WORK TOGETHER"}</p>
          <h2>{zh ? "有类似的品牌影片、商业广告或 AI/CGI 想法？" : "Have a similar film, commercial or AI/CGI brief?"}</h2>
        </div>
        <Link className="editorial-text-link" href="/contact">
          {zh ? "发起合作沟通" : "Start a conversation"} <ArrowUpRight size={16} />
        </Link>
      </section>

      <Link className="editorial-next-project" href={`/work/${nextProject.slug}`}>
        <span>{zh ? "下一个作品" : "Next project"}</span>
        <strong>{t(nextProject.title, language)}</strong>
        <ArrowUpRight size={54} strokeWidth={1.1} />
      </Link>
    </main>
  );
}
