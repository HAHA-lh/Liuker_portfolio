import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProject, isImageProject, projects, SITE_ORIGIN } from "../../content";
import { WorkDetail } from "./work-detail";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) return { title: "Project not found — LIUKER" };
  const title = `${project.title.zh} — LIUKER`;
  const kind = isImageProject(project) ? "平面与角色视觉" : project.category.zh;
  const description = project.summary.zh || `${project.title.zh} · ${kind}（${project.year}）— LIUKER 作品集`;
  const images = project.poster ? [{ url: new URL(project.poster, SITE_ORIGIN).href }] : [];
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      url: `${SITE_ORIGIN}/work/${project.slug}`,
      images,
    },
    twitter: {
      card: images.length ? "summary_large_image" : "summary",
      title,
      description,
      images: images.map((image) => image.url),
    },
  };
}

export function generateStaticParams() {
  return projects.map((project) => ({ slug: project.slug }));
}

export default async function WorkPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) notFound();
  const index = projects.findIndex((item) => item.slug === project.slug);
  const nextProject = projects[(index + 1) % projects.length];
  return <WorkDetail project={project} nextProject={nextProject} />;
}
