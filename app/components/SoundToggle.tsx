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
      ? "音效 开"
      : "SOUND ON"
    : zh
      ? "音效"
      : "SOUND";

  const ariaLabel = enabled
    ? zh
      ? "关闭放映机音效与古典背景乐"
      : "Mute projector sound and classical background score"
    : zh
      ? "开启放映机音效与轻声古典背景乐"
      : "Enable 35mm projector sound and classical background score";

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
