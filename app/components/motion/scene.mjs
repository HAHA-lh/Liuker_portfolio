import { createFilmMaterial } from "./film-material.mjs";

/** @typedef {'zh' | 'en'} MotionLanguage */
/**
 * @typedef {Object} MotionSceneOptions
 * @property {string} [assetBase] Base URL for the scene's image assets.
 * @property {string} [heroVideoSrc] Reuse the site's existing hero video URL.
 * @property {string} [heroPosterSrc] Optional versioned poster URL for the hero video and first-fold image.
 * @property {Record<string, string>} [previewVideoSrcs] Lazy-loaded looping preview videos for filmstrip & 9-grid works.
 * @property {MotionLanguage} [language]
 * @property {boolean} [reducedMotion] Keep the hero on its poster when true.
 */
/**
 * @typedef {Object} MotionScene
 * @property {Promise<void>} ready Resolves after first-fold images/fonts are ready or have fallen back.
 * @property {(time: number) => void} setProgress Set the 0–38 second camera timeline.
 * @property {(language: MotionLanguage) => void} setLanguage
 * @property {(assetName: string | null) => void} setPreviewAsset
 * @property {(hoverId: string | null, pressedId?: string | null) => void} setHotspotState
 * @property {(paused: boolean) => void} setPaused Host-controlled media pause.
 * @property {() => void} startLive Enable the looping hero video, subject to visibility.
 * @property {() => void} dispose Release callbacks, listeners and media resources.
 */
/**
 * Initialize from a client effect. Importing this module does not access the DOM.
 * Each instance owns its video, image requests, renderer and cleanup state.
 * @param {HTMLCanvasElement} canvas
 * @param {MotionSceneOptions} [options]
 * @returns {MotionScene}
 */
export function createMotionScene(canvas, options = {}) {
  const g = canvas.getContext("2d");
  if (!g) throw new Error("LIUKER motion canvas is unavailable");
  const doc = canvas.ownerDocument;
  const view = doc.defaultView;
  const assetBase = (options.assetBase || "/motion/assets").replace(/\/$/, "");
  const previewVideoSrcs = options.previewVideoSrcs || {};
  let language = options.language === "en" ? "en" : "zh";
  let previewAsset = null;
  let hoveredHotspot = null;
  let pressedHotspot = null;
  const reducedMotion = Boolean(options.reducedMotion);
  let disposed = false;
  let paused = false;
  let visible = true;
  let playPending = false;
  let videoFrameId = null;
  let rafId = null;
  const pendingLoads = new Set();

  const W = 1600;
  const H = 900;
  const BLACK = "#101112";
  const WHITE = "#fafaf8";
  const RED = "#e21b24";
  const RED_PRESS = "#c4141c";
  const RED_BASE = "#8f0e15";
  const RED_HILITE = "#ff7d82";
  const SANS_FONT = 'Arial, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  let dpr = Math.min(Math.max(view?.devicePixelRatio || 1, 1), 2);
  const syncCanvasResolution = () => {
    const nextDpr = Math.min(Math.max(view?.devicePixelRatio || 1, 1), 2);
    const nextW = Math.round(W * nextDpr);
    const nextH = Math.round(H * nextDpr);
    if (canvas.width !== nextW || canvas.height !== nextH) {
      dpr = nextDpr;
      canvas.width = nextW;
      canvas.height = nextH;
    }
  };
  syncCanvasResolution();

  const imgs = {};
  const deferredNames = [
    "ballantines",
    "honor",
    "broadcast",
    "how",
    "character",
    "shanhaijing",
    "vw-cc",
    "ghost-stories",
    "avatar",
  ];
  const fallbackImages = new Map();
  function fallbackImage(name) {
    const kind = name === "filmAmber" ? "amber" : name === "filmPerf" ? "perf" : "project";
    if (fallbackImages.has(kind)) return fallbackImages.get(kind);
    const im = doc.createElement("canvas");
    im.width = kind === "amber" ? 1080 : kind === "perf" ? 720 : 1920;
    im.height = kind === "amber" ? 1920 : kind === "perf" ? 1280 : 1080;
    const c = im.getContext("2d");
    c.fillStyle = kind === "project" ? "#1d201d" : "#171611";
    c.fillRect(0, 0, im.width, im.height);
    if (kind === "project") {
      c.fillStyle = "#b8bbb2";
      c.font = `600 72px ${SANS_FONT}`;
      c.textAlign = "center";
      c.fillText("LIUKER", im.width / 2, im.height / 2);
    }
    fallbackImages.set(kind, im);
    return im;
  }

  for (const name of deferredNames) imgs[name] = fallbackImage(name);

  let paintFilm = null;
  let filmMaterialRequested = false;
  let allDeferredRequested = false;
  let idleWarmupTimer = null;
  const requestedDeferred = new Set();
  let sceneTime = 0;
  let live = false;
  let sceneReady = false;

  const imageLoad = (name, url, repaintOnLoad = false) =>
    new Promise((resolve) => {
      const im = doc.createElement("img");
      let settled = false;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        pendingLoads.delete(cancel);
        im.onload = null;
        im.onerror = null;
        if (!disposed) {
          imgs[name] = ok ? im : fallbackImage(name);
          if (ok && repaintOnLoad && sceneReady) {
            filmTextures.delete(name);
            render(sceneTime);
          }
        }
        if (!ok) im.removeAttribute("src");
        resolve();
      };
      const cancel = () => finish(false);
      const timer = setTimeout(() => finish(false), 8000);
      pendingLoads.add(cancel);
      im.onload = () => finish(true);
      im.onerror = () => finish(false);
      im.decoding = "async";
      im.src = url;
    });

  const heroPosterSrc = options.heroPosterSrc || `${assetBase}/hero.webp`;
  const video = doc.createElement("video");
  video.src = options.heroVideoSrc || `${assetBase}/hero.mp4`;
  video.poster = heroPosterSrc;
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = "metadata";
  video.setAttribute("playsinline", "");

  let displayFontRequested = false;
  function ensureDisplayFont() {
    if (displayFontRequested || disposed || !doc.fonts) return;
    displayFontRequested = true;
    doc.fonts
      .load('156px "LIUKER Display"')
      .then(() => {
        if (!disposed && sceneReady && sceneTime >= 7.1) render(sceneTime);
      })
      .catch(() => undefined);
  }

  function ensureFilmMaterial() {
    if (filmMaterialRequested || disposed) return;
    filmMaterialRequested = true;
    Promise.all([
      imageLoad("filmAmber", `${assetBase}/film-scan-amber.jpg`),
      imageLoad("filmPerf", `${assetBase}/film-scan-perf.jpg`),
    ]).then(() => {
      if (disposed) return;
      paintFilm = createFilmMaterial(imgs.filmAmber, imgs.filmPerf, dpr);
      if (sceneReady && sceneTime >= 7.1 && sceneTime < 18.5) render(sceneTime);
    });
  }

  function ensureDeferredAsset(name) {
    if (disposed || !name || requestedDeferred.has(name) || !deferredNames.includes(name)) return;
    requestedDeferred.add(name);
    void imageLoad(name, `${assetBase}/${name}.webp`, true);
  }

  function ensureAllDeferred() {
    if (allDeferredRequested || disposed) return;
    allDeferredRequested = true;
    for (const name of deferredNames) ensureDeferredAsset(name);
  }

  function scheduleIdleWarmup() {
    if (idleWarmupTimer !== null || disposed) return;
    idleWarmupTimer = setTimeout(() => {
      idleWarmupTimer = null;
      if (disposed) return;
      ensureFilmMaterial();
      ensureDisplayFont();
      ensureAllDeferred();
    }, 1800);
  }

  // First-fold readiness ONLY waits on hero.webp (~19KB) for instant paint without blocking on later chapters or fonts.
  const ready = imageLoad("hero", heroPosterSrc).then(() => {
    if (disposed) return;
    sceneReady = true;
    render(sceneTime);
    manageVideo();
  });

  const C = (n) => Math.max(0, Math.min(1, n));
  const M = (a, b, t) => a + (b - a) * t;
  const S = (n) => {
    const v = C(n);
    return v * v * (3 - 2 * v);
  };
  const S2 = (n) => {
    const v = C(n);
    return v * v * v * (v * (v * 6 - 15) + 10);
  };
  const Q = (t, a, b) => S((t - a) / (b - a));
  const Q2 = (t, a, b) => S2((t - a) / (b - a));
  const A = (t, a, b, c, d) => Q(t, a, b) * (1 - Q(t, c, d));

  function rect(x, y, w, h, fill) {
    g.fillStyle = fill;
    g.fillRect(x, y, w, h);
  }
  function round(x, y, w, h, r, fill) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = fill;
    g.fill();
  }

  const english = {
    "联系合作 ↗": "LET’S TALK ↗",
    "百龄坛 / 品牌影片": "Ballantine’s / Brand film",
    "创意，不止于画面。": "Ideas beyond the frame.",
    "影像 · AI / CGI · 动态设计": "Film · AI / CGI · Motion design",
    "播放作品集 ↗": "SHOWREEL ↗",
    "从一个想法开始": "It starts with an idea",
    "同一画面，进入创作流程": "One frame. A creative journey.",
    "01 / LIUKER 人物影像": "01 / LIUKER CHARACTER FILM",
    "从想法": "FROM IDEAS",
    "到每一帧。": "TO EVERY FRAME.",
    "品牌影片": "Brand films",
    "让品牌成为被记住的画面。": "Make a brand unforgettable.",
    "拓展现实之外的视觉可能。": "Visual possibilities beyond reality.",
    "动态设计": "Motion design",
    "用节奏、形态与运动表达。": "Expression through rhythm and motion.",
    "影像作品": "Film",
    "播 / 品牌短片": "BO / Brand film",
    "角色设计": "Character design",
    "小电视 / 角色形象": "Bilibili TV / Character",
    "山海经 × 白桃 / AI 影片": "Mountains & Seas / AI film",
    "LIUKER / 人物影像": "LIUKER / Character film",
    "LIUKER / 全部作品 ↗": "LIUKER / All work ↗",
    "HONOR / 视觉设计": "HONOR / Visual design",
    "HOW_Bra / 品牌影像": "HOW_Bra / Brand film",
    "大众 CC / 三维视觉": "Volkswagen CC / 3D visual",
    "古代穿越怪谈 / AI 影视": "Ancient Ghost Stories / AI film",
    "动态影像": "Motion graphics",
    "不同的世界，同一种好奇心。": "Different worlds. The same curiosity.",
    "原有作品素材 · 作品内容保持独立": "Film · AI / CGI · Motion design",
    "用视觉讲述真实的故事，": "Telling real stories through visuals.",
    "连接品牌、人与更大的世界。": "Connecting brands, people and the world.",
    "每一帧背后，都有一个创作者。": "A creator behind every frame.",
    "下一个值得被看见的画面，从这里开始。": "Your next frame starts here.",
  };

  const englishWidths = {
    "从想法": 530,
    "到每一帧。": 540,
    "让品牌成为被记住的画面。": 400,
    "拓展现实之外的视觉可能。": 400,
    "用节奏、形态与运动表达。": 400,
    "从一个想法开始": 190,
  };

  function text(s, x, y, size = 20, color = BLACK, weight = 400, align = "left") {
    g.fillStyle = color;
    g.font = `${weight} ${size}px ${SANS_FONT}`;
    g.textAlign = align;
    g.textBaseline = "alphabetic";
    const value =
      language === "en"
        ? english[s] || s
        : s === "原有作品素材 · 作品内容保持独立"
          ? "影像 · AI / CGI · 动态设计"
          : s;
    const max = language === "en" ? englishWidths[s] : undefined;
    if (max) g.fillText(value, x, y, max);
    else g.fillText(value, x, y);
  }

  function line(x, y, x2, y2, color = "#ddd", width = 1) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x2, y2);
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
  }

  const FILMSTRIP_PREVIEW_NAMES = ["broadcast", "character", "honor", "how"];
  const GALLERY_PREVIEW_NAMES = [
    "broadcast",
    "ballantines",
    "character",
    "shanhaijing",
    "honor",
    "how",
    "vw-cc",
    "ghost-stories",
  ];
  const previewVideos = new Map();

  function ensurePreviewVideo(name) {
    const src = previewVideoSrcs[name];
    if (!src || disposed) return null;
    let entry = previewVideos.get(name);
    if (entry) return entry;
    const el = doc.createElement("video");
    el.muted = true;
    el.loop = true;
    el.playsInline = true;
    el.preload = "auto";
    el.setAttribute("playsinline", "");
    el.setAttribute("muted", "");
    const onLoaded = () => {
      if (disposed) return;
      render(sceneTime);
      scheduleTick();
    };
    const onError = () => {
      if (disposed) return;
      el.pause();
    };
    el.addEventListener("loadeddata", onLoaded);
    el.addEventListener("error", onError);
    el.src = src;
    el.load();
    entry = { el, pending: false, onLoaded, onError };
    previewVideos.set(name, entry);
    return entry;
  }

  function resolveMediaSource(n) {
    if (n === "heroMotion") {
      return !video.error && video.readyState >= 2 ? video : imgs.hero;
    }
    const pv = previewVideos.get(n);
    if (pv && !pv.el.error && pv.el.readyState >= 2) {
      return pv.el;
    }
    return imgs[n];
  }

  function img(n, x, y, w, h) {
    const im = resolveMediaSource(n);
    if (!im) return;
    const iw = im.videoWidth || im.width;
    const ih = im.videoHeight || im.height;
    if (!iw || !ih) return;
    const r =
      n === "ballantines" && ih >= 480
        ? { x: 0, y: Math.round(ih * (182 / 1080)), w: iw, h: Math.round(ih * (716 / 1080)) }
        : { x: 0, y: 0, w: iw, h: ih };
    const a = Math.max(w / r.w, h / r.h);
    const sw = w / a;
    const sh = h / a;
    g.drawImage(im, r.x + (r.w - sw) / 2, r.y + (r.h - sh) / 2, sw, sh, x, y, w, h);
  }

  function pill(s, x, y, w = 155, fill = BLACK, color = WHITE) {
    round(x, y, w, 49, 25, fill);
    text(s, x + w / 2, y + 31, 16, color, 600, "center");
  }

  function header(dark = false) {
    const ink = dark ? WHITE : BLACK;
    const muted = dark ? "#a8aba6" : "#4f5357";
    text("LIUKER", 65, 62, 32, ink, 900);
    g.save();
    g.font = `900 32px ${SANS_FONT}`;
    const brandW = g.measureText("LIUKER").width;
    g.restore();
    text(".", 65 + brandW + 1, 62, 32, RED, 900);

    const workHot = hoveredHotspot === "nav-work";
    const aboutHot = hoveredHotspot === "nav-about";
    text("WORK", 660, 57, 15, workHot ? ink : muted, 600);
    if (workHot) line(660, 64, 709, 64, RED, 2);
    text("STUDIO", 770, 57, 15, aboutHot ? ink : muted, 600);
    if (aboutHot) line(770, 64, 830, 64, RED, 2);

    const talkPressed = pressedHotspot === "nav-contact";
    const talkHot = hoveredHotspot === "nav-contact" || talkPressed;
    const talkFill = talkPressed ? RED_PRESS : talkHot ? RED : dark ? WHITE : BLACK;
    const talkInk = talkHot ? "#fff" : dark ? BLACK : WHITE;
    g.save();
    if (talkPressed) {
      g.translate(1447.5, 47.5);
      g.scale(0.97, 0.97);
      g.translate(-1447.5, -47.5);
    }
    pill("联系合作 ↗", 1360, 23, 175, talkFill, talkInk);
    g.restore();
    line(65, 87, 1535, 87, dark ? "#ffffff25" : "#10111218");
  }

  function footer(n, s, dark = false) {
    text(n, 65, 836, 13, dark ? "#9fa39f" : "#666", 500);
    text(s, 1535, 836, 13, dark ? "#868a86" : "#666", 400, "right");
  }

  function key(x, y, s = 1, press = 0, active = false) {
    const travel = Math.max(0, Math.min(1, press)) * 7;
    const capFill = press >= 0.9 ? RED_PRESS : active ? "#ef252e" : RED;
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    round(-55, 9, 110, 59, 11, RED_BASE);
    if (active && press < 0.9) {
      g.save();
      g.shadowColor = "rgba(226, 27, 36, 0.42)";
      g.shadowBlur = 18;
      round(-55, travel, 110, 58, 11, capFill);
      g.restore();
    } else {
      round(-55, travel, 110, 58, 11, capFill);
    }
    line(-44, 7 + travel, 44, 7 + travel, active ? "#ffa1a5" : RED_HILITE, 1);
    text("ENTER ↵", 0, 33 + travel, 17, "#fff", 700, "center");
    g.restore();
  }

  function card(n, x, y, w, h, angle = 0, meta = false) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    img(n, -w / 2, -h / 2, w, h);
    if (meta) {
      rect(-w / 2, h / 2, w, 42, BLACK);
      text(n === "ballantines" ? "百龄坛 / 品牌影片" : "LIUKER / SELECTED WORK", -w / 2 + 12, h / 2 + 26, 15, "#ddd", 500);
    }
    g.restore();
  }

  function intro(t) {
    // Concept 01: Swiss Digital Screening Room transitioning cleanly into the 7.1s 35mm filmstrip
    rect(0, 0, W, H, "#0b0b0c");

    const q = Q(t, 3.8, 7.1);
    const frameAlpha = 1 - Q(t, 3.4, 4.8);

    const cx = M(1102, 800, q);
    const cy = M(449, 450, q);
    const w = M(836, 1680, q);
    const h = M(470, 945, q);
    const left = cx - w / 2;
    const top = cy - h / 2;

    if (frameAlpha > 0.01) {
      g.save();
      g.globalAlpha = frameAlpha * 0.45;
      const glow = g.createRadialGradient(cx, cy, w * 0.12, cx, cy, w * 0.78);
      glow.addColorStop(0, "rgba(226, 27, 36, 0.14)");
      glow.addColorStop(1, "rgba(11, 11, 12, 0)");
      g.fillStyle = glow;
      g.fillRect(0, 0, W, H);
      g.restore();
    }

    const activeMedia = q < 0.01 && previewAsset && imgs[previewAsset] ? previewAsset : "heroMotion";
    img(activeMedia, left, top, w, h);

    if (frameAlpha > 0.01) {
      g.save();
      g.globalAlpha = frameAlpha;
      // Subtle floor gradient inside the screening window for bottom dock contrast without dimming the subject
      const dockVeil = g.createLinearGradient(0, top + h * 0.68, 0, top + h);
      dockVeil.addColorStop(0, "rgba(8, 9, 11, 0)");
      dockVeil.addColorStop(1, "rgba(8, 9, 11, 0.46)");
      rect(left, top + h * 0.68, w, h * 0.32, dockVeil);

      g.strokeStyle = "rgba(255, 255, 255, 0.16)";
      g.lineWidth = 1;
      g.strokeRect(left + 0.5, top + 0.5, w - 1, h - 1);
      g.restore();
    }
  }

  // A single project image is preserved through the entire screen / timeline hand-off.
  function filmstrip(t) {
    rect(0, 0, W, H, WHITE);
    const z = M(1680 / 610, 1, Q(t, 7.1, 11));
    const w = 610 * z;
    const h = 343.125 * z;
    if (paintFilm) {
      paintFilm(g, { distance: 0, z, width: 1100 });
    } else {
      ensureFilmMaterial();
      rect(0, 450 - (550 * z), W, 1100 * z, "#181511");
    }
    const projects = ["broadcast", "character", "heroMotion", "honor", "how"];
    for (let j = -2; j <= 2; j++) {
      const x = 800 + j * 660 * z;
      card(projects[j + 2], x, 450, w, h, 0, false);
    }
    const a = A(t, 9.2, 10.2, 10.5, 11);
    g.save();
    g.globalAlpha = a;
    text("THE FRAME", 65, 158, 54, WHITE, 900);
    text("BECOMES A STORY.", 65, 218, 54, WHITE, 900);
    line(0, 686, W, 686, "#ffffff30");
    for (let x = 0; x < 1600; x += 32) {
      line(x, 685, x, 685 + (x % 128 === 0 ? 20 : 9), "#777");
      if (x % 128 === 0) text(`${String(x / 128).padStart(2, "0")}:00`, x + 7, 728, 12, "#888");
    }
    rect(797, 650, 4, 120, RED);
    text("同一画面，进入创作流程", 65, 803, 21, "#eee");
    text("01 / LIUKER 人物影像", 1535, 803, 15, "#888", 400, "right");
    g.restore();
  }

  function pathPose(d) {
    if (d < 1200) return { x: d, y: 0, angle: 0 };
    if (d < 1200 + (630 * Math.PI) / 2) {
      const a = (d - 1200) / 630;
      return { x: 1200 + 630 * Math.sin(a), y: 630 * (1 - Math.cos(a)), angle: a };
    }
    return { x: 1830, y: 630 + d - 1200 - (630 * Math.PI) / 2, angle: Math.PI / 2 };
  }

  const filmTextures = new Map();
  function frameTexture(n) {
    let entry = filmTextures.get(n);
    if (!entry) {
      const c = doc.createElement("canvas");
      c.width = 610;
      c.height = 344;
      entry = { canvas: c, time: -1 };
      filmTextures.set(n, entry);
    }
    const im = resolveMediaSource(n);
    const isVideo = im && "videoWidth" in im;
    const stamp = isVideo ? im.currentTime : 0;
    if (entry.time !== stamp) {
      if (!im) return entry.canvas;
      const iw = im.videoWidth || im.width;
      const ih = im.videoHeight || im.height;
      if (!iw || !ih) return entry.canvas;
      const source =
        n === "ballantines" && ih >= 480
          ? { x: 0, y: Math.round(ih * (182 / 1080)), w: iw, h: Math.round(ih * (716 / 1080)) }
          : { x: 0, y: 0, w: iw, h: ih };
      const scale = Math.max(610 / source.w, 344 / source.h);
      const sw = 610 / scale;
      const sh = 344 / scale;
      entry.canvas.getContext("2d").drawImage(im, source.x + (source.w - sw) / 2, source.y + (source.h - sh) / 2, sw, sh, 0, 0, 610, 344);
      entry.time = stamp;
    }
    return entry.canvas;
  }

  function filmCard(n, d) {
    const a = pathPose(d - 305);
    const b = pathPose(d + 305);
    const p = pathPose(d);
    if (Math.abs(a.angle - b.angle) < 0.00001) {
      card(n, p.x, p.y, 610, 343.125, p.angle);
      return;
    }
    const segments = 16;
    const texture = frameTexture(n);
    const point = (u, v) => {
      const pose = pathPose(d + u - 305);
      return { x: pose.x - Math.sin(pose.angle) * v, y: pose.y + Math.cos(pose.angle) * v };
    };
    g.save();
    g.beginPath();
    for (let i = 0; i <= segments; i++) {
      const pt = point((610 * i) / segments, -171.5625);
      if (i) g.lineTo(pt.x, pt.y);
      else g.moveTo(pt.x, pt.y);
    }
    for (let i = segments; i >= 0; i--) {
      const pt = point((610 * i) / segments, 171.5625);
      g.lineTo(pt.x, pt.y);
    }
    g.closePath();
    g.clip();
    const triangle = (pts, ax, ay, cx, cy, tx, ty) => {
      g.save();
      g.beginPath();
      pts.forEach((pt, i) => {
        const prev = pts[(i + 2) % 3];
        const next = pts[(i + 1) % 3];
        const dx1 = pt.x - prev.x;
        const dy1 = pt.y - prev.y;
        const dx2 = next.x - pt.x;
        const dy2 = next.y - pt.y;
        const l1 = Math.hypot(dx1, dy1);
        const l2 = Math.hypot(dx2, dy2);
        const nx1 = dy1 / l1;
        const ny1 = -dx1 / l1;
        const nx2 = dy2 / l2;
        const ny2 = -dx2 / l2;
        const k = 1.8 / Math.max(0.0001, 1 + nx1 * nx2 + ny1 * ny2);
        const x = pt.x + (nx1 + nx2) * k;
        const y = pt.y + (ny1 + ny2) * k;
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      });
      g.closePath();
      g.clip();
      g.transform(ax, ay, cx, cy, tx, ty);
      g.drawImage(texture, 0, 0);
      g.restore();
    };
    for (let i = 0; i < segments; i++) {
      const x0 = (610 * i) / segments;
      const x1 = (610 * (i + 1)) / segments;
      const dx = x1 - x0;
      const tl = point(x0, -171.5625);
      const tr = point(x1, -171.5625);
      const br = point(x1, 171.5625);
      const bl = point(x0, 171.5625);
      let ax = (tr.x - tl.x) / dx;
      let ay = (tr.y - tl.y) / dx;
      let cx = (br.x - tr.x) / 344;
      let cy = (br.y - tr.y) / 344;
      triangle([tl, tr, br], ax, ay, cx, cy, tl.x - ax * x0, tl.y - ay * x0);
      ax = (br.x - bl.x) / dx;
      ay = (br.y - bl.y) / dx;
      cx = (bl.x - tl.x) / 344;
      cy = (bl.y - tl.y) / 344;
      triangle([tl, br, bl], ax, ay, cx, cy, tl.x - ax * x0, tl.y - ay * x0);
    }
    g.restore();
  }

  function timeline(t, drawMain = true) {
    rect(0, 0, W, H, WHITE);
    const p = Q(t, 11, 18);
    const distance = 3300 * p;
    const pose = pathPose(distance);
    const z = M(1, 0.48, Q(t, 11, 15));
    const rw = M(1100, 520, Q(t, 11, 13));
    if (paintFilm) {
      paintFilm(g, { distance, z, width: rw });
    } else {
      ensureFilmMaterial();
      rect(0, 0, W, H, WHITE);
    }
    g.save();
    g.translate(800, 450);
    g.scale(z, z);
    g.translate(-pose.x, -pose.y);
    const related = [
      [-1320, "broadcast"],
      [-660, "character"],
      [660, "honor"],
      [1320, "how"],
    ];
    for (const [dx, n] of related) filmCard(n, distance + dx);
    if (drawMain) filmCard("heroMotion", distance);
    g.restore();
    const a = A(t, 14.8, 15.8, 18.0, 19.4);
    if (a > 0.005) {
      g.save();
      g.globalAlpha = a;
      text("从想法", 70, 292, 73, "#8b8f94", 700);
      text("到每一帧。", 70, 385, 73, BLACK, 700);
      text("CREATIVE / FROM START TO FINISH", 73, 445, 14, "#777", 500);
      [
        ["01", "品牌影片", "让品牌成为被记住的画面。"],
        ["02", "AI / CGI", "拓展现实之外的视觉可能。"],
        ["03", "动态设计", "用节奏、形态与运动表达。"],
      ].forEach((r, i) => {
        const y = 270 + i * 162;
        const id = `service-${i}`;
        const isPressed = pressedHotspot === id;
        const isHot = hoveredHotspot === id || isPressed;
        const shift = isPressed ? 5 : isHot ? 10 : 0;
        text(r[0], 1130, y, 14, isHot ? RED : "#777", isHot ? 600 : 400);
        text(r[1], 1130 + shift, y + 48, 34, isHot ? "#0b0b0c" : BLACK, 600);
        if (isHot) {
          text("↗", 1530, y + 45, 22, isPressed ? RED_PRESS : RED, 600, "right");
        }
        text(r[2], 1130 + Math.round(shift * 0.4), y + 82, 17, isHot ? "#2e3133" : "#777");
        line(1130, y + 111, 1530, y + 111, isPressed ? RED_PRESS : isHot ? RED : "#ddd", isHot ? 2 : 1);
      });
      // Solid top bar with soft feathered lower edge keeps WORK / STUDIO crisp above the vertical filmstrip.
      const navScrim = g.createLinearGradient(0, 84, 0, 132);
      navScrim.addColorStop(0, "rgba(250,250,248,1)");
      navScrim.addColorStop(1, "rgba(250,250,248,0)");
      rect(0, 0, W, 86, WHITE);
      rect(0, 84, W, 48, navScrim);
      header();
      footer("03 / CREATIVE PROCESS", "SCROLL TO FOLLOW THE FRAME");
      g.restore();
    }
    return { z, pose };
  }

  const grid = [
    [-1, -1, "broadcast", "播 / 品牌短片"],
    [0, -1, "ballantines", "百龄坛 / 品牌影片"],
    [1, -1, "character", "小电视 / 角色形象"],
    [-1, 0, "shanhaijing", "山海经 × 白桃 / AI 影片"],
    [0, 0, "heroMotion", "LIUKER / 全部作品 ↗"],
    [1, 0, "honor", "HONOR / 视觉设计"],
    [-1, 1, "how", "HOW_Bra / 品牌影像"],
    [0, 1, "vw-cc", "大众 CC / 三维视觉"],
    [1, 1, "ghost-stories", "古代穿越怪谈 / AI 影视"],
  ];

  const easeOutQuart = (n) => 1 - Math.pow(1 - C(n), 4);

  function gallery(t, mask = true) {
    const wipe = mask ? Q2(t, 18.0, 20.2) : 1;
    const rot = mask ? Q2(t, 18.0, 20.4) : 1;
    const z = M(0.48, 0.46, Q2(t, 18.0, 22.0));
    const ang = M(Math.PI / 2, 0, rot);
    const top = M(900, 0, wipe);
    const cy = M(450, 510, Q2(t, 18.2, 21.0));

    // Preserve the signature bottom-up black curtain wipe from the vertical filmstrip.
    if (mask && wipe < 0.999) {
      timeline(Math.min(t, 18), false);
    } else {
      rect(0, 0, W, H, BLACK);
    }

    const labelAlpha = mask ? Q2(t, 21.1, 21.95) : 1;
    const labelLift = (1 - labelAlpha) * 6;

    g.save();
    if (mask && wipe < 0.999) {
      g.beginPath();
      g.rect(0, top, W, H - top);
      g.clip();
    }
    rect(0, 0, W, H, BLACK);

    // Stage 1 & 2 physical 9-grid unfold from behind the centerpiece:
    // First the 4 cardinal neighbors slide out along the cross axis, then the 4 corners fan out diagonally.
    // Draw corners first so cardinal cards glide cleanly over them, and the centerpiece stays on top of all 8.
    const unfoldOrder = [
      ...grid.filter(([col, row]) => Math.abs(col) + Math.abs(row) === 2),
      ...grid.filter(([col, row]) => Math.abs(col) + Math.abs(row) === 1),
    ];

    for (const [col, row, n, label] of unfoldOrder) {
      const isCorner = Math.abs(col) + Math.abs(row) === 2;
      const startT = isCorner ? 19.6 : 19.05;
      const dur = isCorner ? 2.1 : 1.95;
      const raw = mask ? C((t - startT) / dur) : 1;
      if (raw <= 0.001) continue;

      const unfold = easeOutQuart(raw);
      const appear = mask ? C((t - startT) / 0.38) : 1;
      const startRatio = isCorner ? 0.24 : 0.0;
      const dist = M(startRatio, 1.0, unfold);
      const cardScale = M(isCorner ? 0.78 : 0.85, 1.0, unfold);

      const targetDx = col * 660 * z;
      const targetDy = row * 435 * z;
      const dx = targetDx * dist;
      const dy = targetDy * dist;

      // Subtle cohesive rotation during early unfold that settles crisp and flat into the 3x3 matrix.
      const orbitAng = ang * 0.45;
      const x = 800 + dx * Math.cos(orbitAng) - dy * Math.sin(orbitAng);
      const y = cy + dx * Math.sin(orbitAng) + dy * Math.cos(orbitAng);
      const cardTilt = isCorner ? col * row * -0.14 * (1 - unfold) + orbitAng : orbitAng;

      g.save();
      g.globalAlpha = appear;
      if (unfold < 0.98) {
        g.shadowColor = "rgba(0, 0, 0, 0.48)";
        g.shadowBlur = 22 * (1 - unfold);
      }
      card(n, x, y, 610 * z * cardScale, 343.125 * z * cardScale, cardTilt, false);
      if (labelAlpha > 0.01) {
        g.shadowBlur = 0;
        g.globalAlpha = appear * labelAlpha;
        text(label, x - 305 * z, y + 195 * z + labelLift, 12, "#929697");
      }
      g.restore();
    }

    // Subtle curtain top edge hairline while rising
    if (mask && wipe > 0.02 && wipe < 0.98) {
      rect(0, top, W, 1, "rgba(255, 255, 255, 0.14)");
    }
    g.restore();

    // Centerpiece heroMotion stays continuously anchored on top while the 8 works unfold out from behind it.
    g.save();
    if (t > 18.8 && t < 21.6) {
      const lift = Math.sin(C((t - 18.8) / 2.8) * Math.PI);
      g.shadowColor = "rgba(0, 0, 0, 0.62)";
      g.shadowBlur = 38 * lift;
    }
    card("heroMotion", 800, cy, 610 * z, 343.125 * z, ang, false);
    g.restore();

    if (labelAlpha > 0.01) {
      g.save();
      g.globalAlpha = labelAlpha;
      text("LIUKER / 全部作品 ↗", 800 - 305 * z, cy + 195 * z + labelLift, 12, "#e7e5dd");
      g.restore();
    }

    const headerAlpha = mask ? Q2(t, 20.1, 21.3) : 1;
    if (headerAlpha > 0.005) {
      const rise = (1 - headerAlpha) * 12;
      g.save();
      g.globalAlpha = headerAlpha;
      header(true);
      g.save();
      g.translate(0, rise);
      text("SELECTED WORK", 65, 176, 58, WHITE, 900);
      text("不同的世界，同一种好奇心。", 1530, 168, 20, "#bbb", 400, "right");
      g.restore();
      footer("04 / SELECTED WORK", "原有作品素材 · 作品内容保持独立", true);
      g.restore();
    }
  }

  function about() {
    rect(0, 0, W, H, WHITE);
    header();
    text("THE PERSON", 65, 270, 116, BLACK, 900);
    text("BEHIND", 65, 390, 116, "#8c9095", 900);
    text("THE FRAME", 65, 510, 116, BLACK, 900);
    g.save();
    g.font = `900 116px ${SANS_FONT}`;
    const frameW = g.measureText("THE FRAME").width;
    g.restore();
    text(".", 65 + frameW + 2, 510, 116, RED, 900);
    text("用视觉讲述真实的故事，", 72, 623, 27, BLACK);
    text("连接品牌、人与更大的世界。", 72, 667, 27, BLACK);
    text("FILMMAKER / CREATIVE DIRECTOR", 72, 742, 15, "#666", 500);
    const im = imgs.avatar;
    const iw = im?.width || 0;
    const ih = im?.height || 0;
    if (iw >= 1275 && ih >= 941) {
      g.drawImage(im, 395, 0, 880, 941, 960, 185, 555, 594);
    } else if (iw && ih) {
      img("avatar", 960, 185, 555, 594);
    }
    line(960, 780, 1515, 780, "#bbb");
    text("LIUKER", 960, 816, 21, BLACK, 800);
    text("ALWAYS CURIOUS.", 1515, 816, 13, "#666", 400, "right");
    footer("05 / ABOUT", "每一帧背后，都有一个创作者。");
  }

  // Stylus tip and the white artboard boundary share one coordinate.
  function stylusWipe(t) {
    gallery(25, false);
    const q = Q(t, 25, 29);
    const x = M(-500, 2200, q);
    const edge = (y) => x + (y - 600) * 0.28;
    g.save();
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(edge(0), 0);
    g.lineTo(edge(900), 900);
    g.lineTo(0, 900);
    g.closePath();
    g.clip();
    about();
    g.restore();
    g.save();
    g.translate(x, 600);
    g.rotate(-Math.atan(0.28));
    g.shadowColor = "#00000038";
    g.shadowBlur = 35;
    g.shadowOffsetX = 20;
    const grad = g.createLinearGradient(-38, 0, 38, 0);
    grad.addColorStop(0, "#181a1d");
    grad.addColorStop(0.28, "#5b6066");
    grad.addColorStop(0.45, "#31353b");
    grad.addColorStop(1, "#0b0c0f");
    round(-38, -840, 76, 1110, 38, grad);
    g.shadowBlur = 0;
    g.beginPath();
    g.moveTo(-34, 240);
    g.lineTo(0, 345);
    g.lineTo(34, 240);
    g.closePath();
    g.fillStyle = "#282b30";
    g.fill();
    g.beginPath();
    g.moveTo(-7, 324);
    g.lineTo(0, 348);
    g.lineTo(7, 324);
    g.fillStyle = "#111";
    g.fill();
    round(-33, -720, 66, 7, 3, RED);
    line(-24, -680, -24, 200, "#777", 1);
    g.restore();
  }

  function contact(t) {
    about();
    const y = M(900, 0, Q(t, 32, 35));
    g.save();
    g.beginPath();
    g.rect(0, y, W, H - y);
    g.clip();
    g.translate(0, y);
    rect(0, 0, W, H, BLACK);
    text("LET’S MAKE", 65, 360, 136, "#7b7f86", 900);
    text("THE NEXT FRAME", 65, 511, 136, WHITE, 900);
    g.save();
    g.font = `900 136px ${SANS_FONT}`;
    const nextFrameW = g.measureText("THE NEXT FRAME").width;
    g.restore();
    text(".", 65 + nextFrameW + 2, 511, 136, RED, 900);
    text("下一个值得被看见的画面，从这里开始。", 73, 604, 26, "#bbb");
    const enterPressed = pressedHotspot === "contact-enter";
    const enterHovered = hoveredHotspot === "contact-enter";
    const enterPress = enterPressed ? 1 : enterHovered ? 0.32 : 0;
    key(1470, 670, 1.2, enterPress, enterHovered || enterPressed);

    const emailHot = hoveredHotspot === "contact-email" || pressedHotspot === "contact-email";
    const wechatHot = hoveredHotspot === "contact-wechat" || pressedHotspot === "contact-wechat";
    const phoneHot = hoveredHotspot === "contact-phone" || pressedHotspot === "contact-phone";

    text("541067143@qq.com", 72, 736, 32, emailHot ? "#ffffff" : WHITE, 400);
    if (emailHot) line(72, 748, 396, 748, RED, 2);

    text("WECHAT  a541067143", 72, 787, 18, wechatHot ? "#f4f2ed" : "#888", wechatHot ? 500 : 400);
    if (wechatHot) line(72, 797, 294, 797, RED, 1.5);

    text("150 7205 9913", 1535, 787, 18, phoneHot ? "#f4f2ed" : "#888", phoneHot ? 500 : 400, "right");
    if (phoneHot) line(1392, 797, 1535, 797, RED, 1.5);
    footer("06 / START SOMETHING", "LIUKER — BEYOND THE FRAME.", true);
    g.restore();
    // Switch top navigation cleanly to dark mode once the dark contact sheet reaches the header.
    const darkHeader = y <= 92;
    rect(0, 0, W, 92, darkHeader ? BLACK : WHITE);
    header(darkHeader);
  }

  function render(time) {
    if (disposed || !sceneReady) return;
    syncCanvasResolution();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = (sceneTime = Math.max(0, Math.min(38, time)));
    g.clearRect(0, 0, W, H);
    if (t < 7.1) intro(t);
    else if (t < 11) filmstrip(t);
    else if (t < 18) timeline(t);
    else if (t < 25) gallery(t);
    else if (t < 29) stylusWipe(t);
    else if (t < 32) about();
    else contact(t);
  }

  function canAnimate() {
    return !disposed && live && !paused && !reducedMotion && visible && !doc.hidden && sceneTime < 29;
  }

  function shouldPlay() {
    return canAnimate() && !video.error;
  }

  function desiredPreviewNames() {
    const active = new Set();
    if (!canAnimate()) return active;
    if (sceneTime < 4.0 && previewAsset && previewVideoSrcs[previewAsset]) {
      active.add(previewAsset);
    } else if (sceneTime >= 14.5 && sceneTime < 29) {
      for (const name of GALLERY_PREVIEW_NAMES) {
        if (previewVideoSrcs[name]) active.add(name);
      }
    } else if (sceneTime >= 5.5 && sceneTime < 14.5) {
      for (const name of FILMSTRIP_PREVIEW_NAMES) {
        if (previewVideoSrcs[name]) active.add(name);
      }
    }
    return active;
  }

  function hasActivePreviewVideo() {
    for (const entry of previewVideos.values()) {
      if (!entry.el.paused && !entry.el.error) return true;
    }
    return false;
  }

  function syncPreviewVideos() {
    const wanted = desiredPreviewNames();
    for (const name of wanted) {
      const entry = ensurePreviewVideo(name);
      if (!entry || entry.el.error) continue;
      if (entry.el.paused && !entry.pending) {
        entry.pending = true;
        entry.el
          .play()
          .then(
            () => {
              if (canAnimate() && desiredPreviewNames().has(name)) scheduleTick();
              else entry.el.pause();
            },
            () => undefined,
          )
          .finally(() => {
            entry.pending = false;
          });
      }
    }
    for (const [name, entry] of previewVideos.entries()) {
      if (!wanted.has(name) && !entry.el.paused) {
        entry.el.pause();
      }
    }
  }

  function stopTicks() {
    if (videoFrameId !== null) {
      video.cancelVideoFrameCallback?.(videoFrameId);
      videoFrameId = null;
    }
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  let lastRaf = 0;
  function scheduleTick() {
    const heroActive = shouldPlay() && !video.paused;
    const previewsActive = canAnimate() && hasActivePreviewVideo();
    if ((!heroActive && !previewsActive) || !sceneReady || videoFrameId !== null || rafId !== null) return;
    if (heroActive && "requestVideoFrameCallback" in video) {
      videoFrameId = video.requestVideoFrameCallback(() => {
        videoFrameId = null;
        if ((shouldPlay() && !video.paused) || (canAnimate() && hasActivePreviewVideo())) {
          render(sceneTime);
          scheduleTick();
        }
      });
    } else {
      rafId = requestAnimationFrame((now) => {
        rafId = null;
        if ((shouldPlay() && !video.paused) || (canAnimate() && hasActivePreviewVideo())) {
          if (now - lastRaf >= 32) {
            lastRaf = now;
            render(sceneTime);
          }
          scheduleTick();
        }
      });
    }
  }

  function manageVideo() {
    syncPreviewVideos();
    if (!shouldPlay()) {
      video.pause();
      if (!canAnimate() || !hasActivePreviewVideo()) stopTicks();
      else scheduleTick();
      return;
    }
    if (video.paused && !playPending) {
      playPending = true;
      video
        .play()
        .then(
          () => {
            if (shouldPlay()) scheduleTick();
            else {
              video.pause();
              if (!hasActivePreviewVideo()) stopTicks();
            }
          },
          () => {
            if (!hasActivePreviewVideo()) stopTicks();
          },
        )
        .finally(() => {
          playPending = false;
        });
    } else scheduleTick();
  }

  function onVideoReady() {
    if (disposed) return;
    render(sceneTime);
    manageVideo();
    scheduleIdleWarmup();
  }
  function onVideoError() {
    if (disposed) return;
    video.pause();
    if (!hasActivePreviewVideo()) stopTicks();
    render(sceneTime);
  }
  function onVideoPause() {
    if (!hasActivePreviewVideo()) stopTicks();
  }

  video.addEventListener("loadeddata", onVideoReady);
  video.addEventListener("error", onVideoError);
  video.addEventListener("pause", onVideoPause);
  doc.addEventListener("visibilitychange", manageVideo);

  let observer = null;
  if (typeof IntersectionObserver !== "undefined") {
    const rectBox = canvas.getBoundingClientRect();
    visible =
      canvas.isConnected &&
      rectBox.bottom > 0 &&
      rectBox.right > 0 &&
      rectBox.top < (view?.innerHeight || 900) &&
      rectBox.left < (view?.innerWidth || 1600);
    observer = new IntersectionObserver(
      (entries) => {
        if (disposed) return;
        visible = entries.some((entry) => entry.isIntersecting);
        manageVideo();
      },
      { threshold: 0 },
    );
    observer.observe(canvas);
  }

  video.load();

  return {
    ready,
    setProgress(time) {
      if (disposed) return;
      sceneTime = Math.max(0, Math.min(38, Number.isFinite(time) ? time : 0));
      if (sceneTime >= 2.5) {
        ensureFilmMaterial();
        ensureDisplayFont();
        ensureAllDeferred();
      }
      render(sceneTime);
      manageVideo();
    },
    setLanguage(nextLanguage) {
      if (disposed) return;
      language = nextLanguage === "en" ? "en" : "zh";
      render(sceneTime);
    },
    setPreviewAsset(nextAsset) {
      if (disposed) return;
      previewAsset = nextAsset || null;
      if (previewAsset) ensureDeferredAsset(previewAsset);
      syncPreviewVideos();
      if (sceneTime < 7.1) render(sceneTime);
    },
    setHotspotState(nextHover, nextPressed = null) {
      if (disposed) return;
      const h = nextHover || null;
      const p = nextPressed || null;
      if (h === hoveredHotspot && p === pressedHotspot) return;
      hoveredHotspot = h;
      pressedHotspot = p;
      render(sceneTime);
    },
    setPaused(nextPaused) {
      if (disposed) return;
      paused = Boolean(nextPaused);
      manageVideo();
    },
    startLive() {
      if (disposed) return;
      live = true;
      if (!reducedMotion) {
        video.preload = "auto";
      }
      manageVideo();
      scheduleIdleWarmup();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      live = false;
      if (idleWarmupTimer !== null) {
        clearTimeout(idleWarmupTimer);
        idleWarmupTimer = null;
      }
      stopTicks();
      observer?.disconnect();
      doc.removeEventListener("visibilitychange", manageVideo);
      video.removeEventListener("loadeddata", onVideoReady);
      video.removeEventListener("error", onVideoError);
      video.removeEventListener("pause", onVideoPause);
      video.pause();
      video.removeAttribute("src");
      video.removeAttribute("poster");
      video.load();
      for (const entry of previewVideos.values()) {
        entry.el.removeEventListener("loadeddata", entry.onLoaded);
        entry.el.removeEventListener("error", entry.onError);
        entry.el.pause();
        entry.el.removeAttribute("src");
        entry.el.load();
      }
      previewVideos.clear();
      for (const cancel of [...pendingLoads]) cancel();
      pendingLoads.clear();
      for (const im of Object.values(imgs)) {
        if (im instanceof HTMLImageElement) {
          im.onload = null;
          im.onerror = null;
          im.removeAttribute("src");
        }
      }
      for (const name of Object.keys(imgs)) delete imgs[name];
      filmTextures.clear();
      fallbackImages.clear();
      paintFilm = null;
    },
  };
}
