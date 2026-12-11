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
      ? "关闭轻声古典背景乐（保留精密机械滚动刻度音）"
      : "Mute classical background score (keeps precision mechanical scroll detents active)"
    : zh
      ? "开启轻声古典背景乐（精密机械滚动刻度音已默认开启）"
      : "Enable quiet classical background score (precision mechanical scroll detents are always active)";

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
