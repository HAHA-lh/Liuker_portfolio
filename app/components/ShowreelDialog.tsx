"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MEDIA_PRIORITY, selectShowreelVideoSource, unlockMediaPriority } from "../hero-media";
import { useLanguage } from "../language";
import { useSoundscape } from "../soundscape";
import { preparedVideoSource } from "../video-preload";
import "./showreel-dialog.css";

export function ShowreelDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { language } = useLanguage();
  const { setMediaDuck } = useSoundscape();
  const zh = language === "zh";
  const closeRef = useRef<HTMLButtonElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoSource] = useState(() => selectShowreelVideoSource());
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setMediaDuck("showreel-dialog", open);
    return () => setMediaDuck("showreel-dialog", false);
  }, [open, setMediaDuck]);

  useEffect(() => {
    if (!open) return;
    unlockMediaPriority(MEDIA_PRIORITY.showreel);
    const video = videoRef.current;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.body.classList.add("modal-open");
    window.addEventListener("keydown", onKeyDown);
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 30);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.classList.remove("modal-open");
      window.removeEventListener("keydown", onKeyDown);
      video?.pause();
    };
  }, [onClose, open]);

  if (!open) return null;

  const retry = () => {
    setFailed(false);
    setLoading(true);
    const video = videoRef.current;
    if (video) {
      video.load();
      video.play().catch(() => undefined);
    }
  };

  return (
    <div
      className="editorial-reel-dialog"
      role="dialog"
      aria-modal="true"
      aria-label="LIUKER Showreel"
      onMouseDown={onClose}
    >
      <div
        className="editorial-reel-panel"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          ref={closeRef}
          type="button"
          className="editorial-reel-close"
          onClick={onClose}
          aria-label={zh ? "关闭 Showreel" : "Close showreel"}
        >
          <X size={20} />
        </button>

        {loading && !failed ? (
          <div className="editorial-reel-status" role="status">
            <span>{zh ? "正在缓冲 Showreel…" : "Loading Showreel…"}</span>
          </div>
        ) : null}

        {failed ? (
          <div className="editorial-reel-status is-error" role="alert">
            <div className="editorial-reel-error-box">
              <p>{zh ? "当前网络加载作品集视频失败，请重试。" : "Unable to load the showreel right now. Please try again."}</p>
              <button type="button" className="editorial-reel-retry" onClick={retry}>
                {zh ? "重新加载" : "Retry"}
              </button>
            </div>
          </div>
        ) : null}

        <video
          ref={videoRef}
          src={preparedVideoSource(videoSource)}
          poster="/motion/assets/hero.webp?v=hero02-1080p"
          controls
          controlsList="nodownload"
          autoPlay
          playsInline
          preload="metadata"
          onLoadedData={() => {
            setLoading(false);
            unlockMediaPriority(MEDIA_PRIORITY.archive);
          }}
          onCanPlay={() => setLoading(false)}
          onPlaying={() => setLoading(false)}
          onTimeUpdate={() => {
            if (loading) setLoading(false);
          }}
          onError={() => {
            setLoading(false);
            setFailed(true);
          }}
        />
      </div>
    </div>
  );
}
