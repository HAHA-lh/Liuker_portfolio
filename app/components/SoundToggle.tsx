"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../language";
import { FOLEY_PRESETS, useSoundscape } from "../soundscape";

export function SoundToggle({
  variant = "header",
  placement,
  className = "",
}: {
  variant?: "hero" | "header" | "footnote";
  placement?: "down-right" | "up-left";
  className?: string;
}) {
  const { language } = useLanguage();
  const {
    enabled,
    ducked,
    bgmVolume,
    foleyPreset,
    toggle,
    setBgmVolume,
    setFoleyPreset,
  } = useSoundscape();
  const zh = language === "zh";
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const resolvedPlacement = placement ?? (variant === "footnote" ? "up-left" : "down-right");
  const activeFoley = FOLEY_PRESETS.find((item) => item.id === foleyPreset) ?? null;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const label = enabled
    ? zh
      ? "声场 开"
      : "SOUND ON"
    : zh
      ? "声场"
      : "SOUND";

  const ariaLabel = zh
    ? `打开暗房声场面板（背景乐：${enabled ? "已开" : "已关"}，滚动拟音：${activeFoley ? activeFoley.zh : "已关"}）`
    : `Open darkroom sound deck (Score: ${enabled ? "on" : "off"}, Scroll foley: ${activeFoley ? activeFoley.en : "off"})`;

  // Map internal whisper range (0.015 - 0.24) to intuitive 10% - 100% display
  const volPercent = Math.round(((bgmVolume - 0.015) / (0.24 - 0.015)) * 90 + 10);

  return (
    <div
      ref={wrapRef}
      data-sound-deck="true"
      className={`sound-deck-wrap${open ? " is-open" : ""}${className ? ` ${className}` : ""}`}
    >
      <button
        ref={triggerRef}
        type="button"
        data-sound-toggle="true"
        data-sound-state={enabled ? (ducked ? "ducked" : "on") : "off"}
        className={`sound-toggle sound-toggle--${variant}${enabled ? " is-on" : ""}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={ariaLabel}
      >
        <span className="sound-bars" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="sound-label">{label}</span>
      </button>

      {open ? (
        <div
          className={`sound-deck sound-deck--${resolvedPlacement}`}
          role="dialog"
          aria-label={zh ? "暗房声场控制台" : "Darkroom Sound Deck"}
        >
          {/* Section 1: Classical Ambient Score */}
          <div className="sound-deck-section">
            <div className="sound-deck-head">
              <span className="sound-deck-eyebrow">
                <i className="sound-deck-dot" aria-hidden="true" />
                {zh ? "古典背景乐" : "AMBIENT SCORE"}
              </span>
              <button
                type="button"
                data-bgm-switch="true"
                className={`sound-deck-switch${enabled ? " is-on" : ""}`}
                onClick={toggle}
                aria-pressed={enabled}
              >
                {enabled ? (zh ? "已开启" : "ON") : (zh ? "开启" : "OFF")}
              </button>
            </div>

            <div className="sound-deck-track">
              <div className="sound-deck-track-meta">
                <strong>Darkroom Resonance</strong>
                <small>{zh ? "极简毛毡独奏钢琴" : "Minimalist Felt Piano"}</small>
              </div>
              <label className="sound-deck-vol">
                <span className="sr-only">{zh ? "背景音乐音量" : "Score volume"}</span>
                <input
                  type="range"
                  min={15}
                  max={240}
                  step={5}
                  value={Math.round(bgmVolume * 1000)}
                  onChange={(event) => setBgmVolume(Number(event.target.value) / 1000)}
                />
                <span>{volPercent}%</span>
              </label>
            </div>
          </div>

          <div className="sound-deck-divider" aria-hidden="true" />

          {/* Section 2: 6 Signature Scroll Foley Presets */}
          <div className="sound-deck-section">
            <div className="sound-deck-head">
              <span className="sound-deck-eyebrow">
                <i className="sound-deck-dot" aria-hidden="true" />
                {zh ? "滚动拟音 · 6 选 1" : "SCROLL FOLEY"}
              </span>
              <button
                type="button"
                data-foley-mute="true"
                className={`sound-deck-mute${foleyPreset === "off" ? " is-muted" : ""}`}
                onClick={() => setFoleyPreset(foleyPreset === "off" ? "feltNotes" : "off")}
                aria-pressed={foleyPreset === "off"}
              >
                {foleyPreset === "off" ? (zh ? "已关闭" : "MUTED") : (zh ? "关闭拟音" : "MUTE")}
              </button>
            </div>

            <div className="sound-deck-grid" role="radiogroup" aria-label={zh ? "选择滚动音效" : "Choose scroll foley"}>
              {FOLEY_PRESETS.map((preset) => {
                const active = foleyPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-foley-option={preset.id}
                    className={`sound-deck-item${active ? " is-active" : ""}`}
                    onClick={() => setFoleyPreset(preset.id)}
                    title={zh ? preset.noteZh : preset.noteEn}
                  >
                    <span className="sound-deck-code">{preset.code}</span>
                    <span className="sound-deck-name">{zh ? preset.zh : preset.en}</span>
                  </button>
                );
              })}
            </div>

            <p className="sound-deck-hint">
              {activeFoley
                ? zh
                  ? `${activeFoley.noteZh} · 滑动页面即时感受`
                  : `${activeFoley.noteEn} · Scroll to feel`
                : zh
                  ? "滚动拟音已静音，点选任意 01–06 即可开启"
                  : "Scroll foley muted — pick any 01–06 preset"}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
