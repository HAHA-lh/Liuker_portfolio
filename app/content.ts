import { projectRows } from "./project-rows.generated";
import { mediaUrl } from "./media-delivery";

export type Language = "zh" | "en";

export type LocalizedText = {
  zh: string;
  en: string;
};

export type Project = {
  slug: string;
  title: LocalizedText;
  category: LocalizedText;
  year: string;
  role: LocalizedText;
  duration: string;
  summary: LocalizedText;
  challenge: LocalizedText;
  process: LocalizedText;
  result: LocalizedText;
  tools: string[];
  previewVideo: string;
  heroVideo: string;
  poster: string;
  visual: string;
  featured: boolean;
  featuredOrder: number | null;
};

export const SITE_ORIGIN = "https://liuker.space";

const templateVisuals: Record<string, string> = {
  afterglow: "linear-gradient(135deg, #160c22 0%, #6c2868 42%, #ef7b40 100%)",
  "neon-pulse": "linear-gradient(135deg, #08072a 0%, #491f9a 48%, #ff3864 100%)",
  "quiet-tides": "linear-gradient(135deg, #07151f 0%, #1d6175 52%, #cfb988 100%)",
  "kinetic-type": "linear-gradient(135deg, #1d1025 0%, #b10076 46%, #ffbf36 100%)",
  "orbital-form": "linear-gradient(135deg, #07151a 0%, #107d7a 45%, #ff714b 100%)",
  nocturne: "linear-gradient(135deg, #09091c 0%, #342d88 48%, #ea3f71 100%)",
};

export const siteContent = {
  name: "LIUKER",
  role: { zh: "视频创作者 / 动态设计师", en: "VIDEO CREATOR / MOTION DESIGNER" },
  heroIntro: {
    zh: "用影像、节奏与设计，把想法变成让人记住的画面。",
    en: "Turning ideas into memorable moving images through film, rhythm and design.",
  },
  about: {
    zh: "独立视觉创作者，专注品牌影片、商业广告、AI/CGI 影像与动态设计，从前期概念、分镜视觉到后期成片独立交付。",
    en: "Independent visual creator focusing on brand films, commercials, AI/CGI visuals and motion design — delivering from concept and storyboards to final film.",
  },
  contact: {
    heading: { zh: "一起创造下一帧", en: "LET'S MAKE THE NEXT FRAME" },
    note: {
      zh: "欢迎品牌合作、商业广告、AI/CGI 视觉与创意项目洽谈，可通过邮箱、微信或电话直接联系。",
      en: "Available for brand films, commercials, AI/CGI and creative direction. Reach out directly via email, WeChat or phone.",
    },
  },
  nav: {
    work: { zh: "作品", en: "Work" },
    about: { zh: "关于", en: "About" },
    experience: { zh: "经历与技能", en: "Experience" },
    contact: { zh: "联系", en: "Contact" },
  },
  experience: [
    {
      year: "2025 — NOW",
      title: { zh: "CGI视频创作者 / 自由职业", en: "CGI Video Creator / Freelance" },
      note: {
        zh: "品牌短片、社交内容与动态视觉。",
        en: "Brand films, social content and motion visuals.",
      },
    },
    {
      year: "2021 — 2024",
      title: { zh: "直播礼物动态设计", en: "Live Gift Motion Design" },
      note: {
        zh: "前期构思、中期制作、礼物上线",
        en: "Concept development, production and gift launch.",
      },
    },
    {
      year: "2018 — 2020",
      title: { zh: "后期与动态设计", en: "Post-production & Motion Design" },
      note: {
        zh: "视觉研究、分镜与设计系统。",
        en: "Visual research, storyboards and design systems.",
      },
    },
  ],
  skills: [
    "Premiere Pro",
    "After Effects",
    "DaVinci Resolve",
    "Cinema 4D",
    "Blender",
    "Photoshop",
    "Illustrator",
    "Figma",
  ],
  capabilities: [
    { zh: "创意与分镜", en: "Concept & Storyboard" },
    { zh: "导演与拍摄", en: "Direction & Production" },
    { zh: "剪辑与调色", en: "Edit & Color" },
    { zh: "动态图形与三维", en: "Motion & 3D" },
  ],
} as const;

export const projects: Project[] = projectRows.map((rawRow) => {
  const row: {
    slug: string;
    templateSlug: string;
    titleZh: string;
    titleEn: string;
    categoryZh: string;
    categoryEn: string;
    year: string;
    roleZh: string;
    roleEn: string;
    duration: string;
    previewVideo: string;
    fullVideo: string;
    cover: string;
    visual: string;
    summaryZh: string;
    summaryEn: string;
    challengeZh: string;
    challengeEn: string;
    processZh: string;
    processEn: string;
    resultZh: string;
    resultEn: string;
    tools: readonly string[];
    featured: boolean;
    featuredOrder: number | null;
  } = rawRow;
  const imageOnly = /\.(webp|avif|png|jpe?g)(\?|$)/i.test(row.fullVideo) || row.duration.toUpperCase() === "IMAGE";
  const fallbackVisual = templateVisuals[row.templateSlug] ?? templateVisuals.afterglow;

  return {
    slug: row.slug,
    title: {
      zh: row.titleZh || row.titleEn || row.slug,
      en: row.titleEn || row.titleZh || row.slug,
    },
    category: {
      zh: row.categoryZh || (imageOnly ? "视觉概念" : "影像作品"),
      en: row.categoryEn || (imageOnly ? "Visual Concept" : "Film Work"),
    },
    year: row.year || "",
    role: {
      zh: row.roleZh || "",
      en: row.roleEn || "",
    },
    duration: row.duration || "",
    summary: { zh: row.summaryZh || "", en: row.summaryEn || "" },
    challenge: { zh: row.challengeZh || "", en: row.challengeEn || "" },
    process: { zh: row.processZh || "", en: row.processEn || "" },
    result: { zh: row.resultZh || "", en: row.resultEn || "" },
    tools: row.tools.length ? [...row.tools] : [],
    previewVideo: imageOnly ? "" : mediaUrl(row.previewVideo || "", "preview"),
    heroVideo: mediaUrl(row.fullVideo || "", "full"),
    poster: mediaUrl(row.cover || "", "poster"),
    visual: row.visual || fallbackVisual,
    featured: row.featured,
    featuredOrder: row.featuredOrder,
  };
});

export function isImageProject(project: Pick<Project, "heroVideo" | "duration">) {
  return /\.(webp|avif|png|jpe?g)(\?|$)/i.test(project.heroVideo) || project.duration.toUpperCase() === "IMAGE";
}

export function getFeaturedProjects() {
  return projects
    .filter((project) => project.featured)
    .sort((a, b) => (a.featuredOrder ?? Number.MAX_SAFE_INTEGER) - (b.featuredOrder ?? Number.MAX_SAFE_INTEGER));
}

export function t(value: LocalizedText, language: Language) {
  return value[language];
}

export function getProject(slug: string) {
  return projects.find((project) => project.slug === slug);
}
