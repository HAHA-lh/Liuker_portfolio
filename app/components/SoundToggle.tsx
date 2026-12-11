"use client";

import { useLanguage } from "../language";
import { useSoundscape } from "../soundscape";

export function SoundToggle({
  variant = "header",
  className = "",
}: {
  variant?: "hero" | "header" | "footnote";
  className?: string;
}) {
  const { language } = useLanguage();
  const { enabled, ducked, toggle } = useSoundscape();
  const zh = language === "zh";

  const label = enabled
    ? zh
      ? "音乐 开"
      : "SCORE ON"
    : zh
      ? "音乐"
      : "SCORE";

  const ariaLabel = enabled
    ? zh
      ? "关闭轻声古典背景乐（保留 35mm 滚动走片音效）"
      : "Mute classical background score (keeps 35mm projector scroll foley active)"
    : zh
      ? "开启轻声古典背景乐（35mm 滚动走片音效已默认开启）"
      : "Enable quiet classical background score (35mm projector scroll foley is always active)";

  return (
    <button
      type="button"
      data-sound-toggle="true"
      data-sound-state={enabled ? (ducked ? "ducked" : "on") : "off"}
      className={`sound-toggle sound-toggle--${variant}${enabled ? " is-on" : ""}${className ? ` ${className}` : ""}`}
      onClick={toggle}
      aria-pressed={enabled}
      aria-label={ariaLabel}
    >
      <span className="sound-bars" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="sound-label">{label}</span>
    </button>
  );
}
