import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("content catalog has 58 clean enabled works with zero missing media and zero dirty filenames", () => {
  const generated = read("app/project-rows.generated.ts");
  const rows = JSON.parse(generated.replace(/^[\s\S]*?=\s*/, "").replace(/\s+as const;\s*$/, ""));
  assert.equal(rows.length, 58);

  const slugs = new Set();
  for (const row of rows) {
    assert.ok(!slugs.has(row.slug), `duplicate slug: ${row.slug}`);
    slugs.add(row.slug);
    assert.doesNotMatch(row.titleZh, /ChatGPT_Image_|F2K编辑|PHILPS|神诞树/, `dirty zh title: ${row.titleZh}`);
    assert.doesNotMatch(row.titleEn, /ChatGPT_Image_|F2K编辑|PHILPS/, `dirty en title: ${row.titleEn}`);
    for (const field of ["cover", "fullVideo", "previewVideo"]) {
      const value = row[field];
      if (!value || /^https?:/.test(value)) continue;
      const diskPath = path.join(root, "public", value.split("?")[0].replace(/^\//, ""));
      assert.ok(fs.existsSync(diskPath), `missing media for ${row.slug}.${field}: ${value}`);
    }
  }
});

test("app/content.ts does not fall back to demo placeholder copy", () => {
  const contentTs = read("app/content.ts");
  assert.doesNotMatch(contentTs, /情绪短片演示|纪录片演示|广告演示|当前内容均为演示占位|尚未配置/);
  assert.match(contentTs, /SITE_ORIGIN\s*=\s*"https:\/\/liuker\.space"/);
});

test("homepage contact-sheet and gallery have distinct destinations with no duplicate covers", () => {
  const motionHome = read("app/motion-home.tsx");
  const slugs = [...motionHome.matchAll(/slug:\s*"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(slugs.length >= 11, "expected 3 hero contact-sheet slots + 8 selected gallery items");
  const gallerySlugs = slugs.slice(3, 11);
  assert.equal(gallerySlugs.length, 8);
  assert.equal(new Set(gallerySlugs).size, 8, `gallery contains duplicate slugs: ${gallerySlugs.join(", ")}`);
  assert.match(motionHome, /ContactSheetWordmark/);
  assert.match(motionHome, /ShowreelDialog/);
});

test("root layout and ShowreelDialog stay lightweight without legacy CSS or framer-motion", () => {
  const layout = read("app/layout.tsx");
  assert.match(layout, /import "\.\/base\.css"/);
  assert.doesNotMatch(layout, /globals\.css|reference-layout\.css|editorial\.css|@fontsource\/kanit/);
  assert.doesNotMatch(layout, /icons:\s*\{\s*icon:\s*"\/og\.png"/);
  assert.ok(fs.existsSync(path.join(root, "app/icon.svg")));

  const dialog = read("app/components/ShowreelDialog.tsx");
  assert.doesNotMatch(dialog, /framer-motion/);
});

test("work detail, portfolio group, and contact pages stay free of legacy regressions", () => {
  const detailPage = read("app/work/[slug]/page.tsx");
  assert.doesNotMatch(detailPage, /liuker-portfolio\.vercel\.app/);
  assert.match(detailPage, /SITE_ORIGIN/);

  const groupPage = read("app/portfolio/[group]/portfolio-field-page.tsx");
  assert.doesNotMatch(groupPage, /DEMO \/|三个方向|Three fields|ClickSpark|framer-motion/);

  const portfolioLayout = read("app/portfolio/layout.tsx");
  assert.doesNotMatch(portfolioLayout, /globals\.css/);

  const robots = read("public/robots.txt");
  assert.match(robots, /Sitemap:\s*https:\/\/liuker\.space\/sitemap\.xml/);
  assert.ok(fs.existsSync(path.join(root, "app/sitemap.ts")));
});
