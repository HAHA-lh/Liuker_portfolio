import type { MetadataRoute } from "next";
import { projects, SITE_ORIGIN } from "./content";
import { portfolioGroups } from "./portfolio-groups";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-12-10");

  const corePages: MetadataRoute.Sitemap = [
    { url: `${SITE_ORIGIN}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_ORIGIN}/work`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_ORIGIN}/contact`, lastModified, changeFrequency: "monthly", priority: 0.8 },
  ];

  const groupPages: MetadataRoute.Sitemap = portfolioGroups.map((group) => ({
    url: `${SITE_ORIGIN}/portfolio/${group.id}`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.75,
  }));

  const projectPages: MetadataRoute.Sitemap = projects.map((project) => ({
    url: `${SITE_ORIGIN}/work/${project.slug}`,
    lastModified,
    changeFrequency: "monthly",
    priority: project.featured ? 0.8 : 0.65,
  }));

  return [...corePages, ...groupPages, ...projectPages];
}
