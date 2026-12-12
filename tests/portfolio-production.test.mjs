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

test("homepage preserves 38s motion timeline with Concept 01 screening room hero and unique gallery cards", () => {
  const motionHome = read("app/motion-home.tsx");
  const fallback = read("app/components/HomeStaticFallback.tsx");
  const scene = read("app/components/motion/scene.mjs");

  assert.match(motionHome, /createMotionScene/);
  assert.match(motionHome, /previewVideoSrcs:\s*PREVIEW_VIDEO_SRCS/);
  assert.match(motionHome, /sr-play-dock/);
  assert.match(motionHome, /motion-chapter-tip/);
  assert.match(motionHome, /ShowreelDialog/);
  assert.match(scene, /setPreviewAsset/);
  assert.match(scene, /setHotspotState/);
  assert.match(scene, /RED\s*=\s*"#e21b24"/);
  assert.doesNotMatch(scene, /#ff294f/i);
  assert.match(scene, /previewVideos/);
  assert.match(scene, /filmstrip\(t\)/);
  assert.match(scene, /stylusWipe\(t\)/);

  const contactCss = read("app/contact/contact.css");
  assert.doesNotMatch(contactCss, /#ff244e|#e0173e|#b40c30|#9c1531/i);

  const baseCss = read("app/base.css");
  assert.match(baseCss, /\.roll-label/);
  assert.match(baseCss, /\.cinema-diode/);
  assert.match(baseCss, /\.scroll-reveal/);
  assert.ok(fs.existsSync(path.join(root, "app/components/RollText.tsx")));
  assert.ok(fs.existsSync(path.join(root, "app/components/ScrollReveal.tsx")));
  assert.ok(fs.existsSync(path.join(root, "app/soundscape.tsx")));
  assert.ok(fs.existsSync(path.join(root, "app/components/SoundToggle.tsx")));
  assert.ok(fs.existsSync(path.join(root, "public/media/audio/darkroom-resonance-loop.m4a")));
  const soundscapeTsx = read("app/soundscape.tsx");
  for (const preset of ["feltNotes", "tourbillon", "tapeScrub", "lensGlass", "brassGear", "pizzicato"]) {
    assert.match(soundscapeTsx, new RegExp(preset), `missing foley preset: ${preset}`);
  }
  assert.match(baseCss, /\.sound-deck/);
  assert.match(read("app/layout.tsx"), /SoundscapeProvider/);
  assert.match(read("vercel.json"), /"hkg1"/);
  assert.match(read("next.config.ts"), /\/motion\/:path\*/);
  assert.match(read("app/motion-home.tsx"), /lazy\(\(\)\s*=>\s*import\("\.\/components\/HomeStaticFallback"\)/);
  assert.match(read("app/components/motion/scene.mjs"), /ensureFilmMaterial/);
  assert.match(read("app/work/work-index.tsx"), /editorial-closing-card/);
  assert.match(read("app/work/[slug]/work-detail.tsx"), /editorial-closing-card/);

  const workCardsBlock = motionHome.match(/const workCards\s*=\s*\[([\s\S]*?)\];/)?.[1] ?? "";
  const workCardHrefs = [...workCardsBlock.matchAll(/href:\s*"(\/work[^"]*)"/g)].map((m) => m[1]);
  assert.equal(workCardHrefs.length, 9);
  assert.equal(new Set(workCardHrefs).size, 9, `motion 9-grid contains duplicate routes: ${workCardHrefs.join(", ")}`);

  const galleryBlock = fallback.match(/SELECTED_GALLERY_ITEMS\s*=\s*\[([\s\S]*?)\]\.flatMap/)?.[1] ?? "";
  const gallerySlugs = [...galleryBlock.matchAll(/slug:\s*"([^"]+)"/g)].map((m) => m[1]);
  assert.equal(gallerySlugs.length, 8);
  assert.equal(new Set(gallerySlugs).size, 8, `static gallery contains duplicate slugs: ${gallerySlugs.join(", ")}`);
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
