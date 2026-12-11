"use client";

import Link from "next/link";
import { useLanguage } from "../language";
import { ThemeToggle } from "../theme";
import { RollText } from "./RollText";
import { SoundToggle } from "./SoundToggle";
import "./site-header.css";

type ActiveNav = "work" | "contact" | "none";

export function SiteHeader({
  active = "none",
  showThemeToggle = true,
}: {
  active?: ActiveNav;
  showThemeToggle?: boolean;
}) {
  const { language, setLanguage } = useLanguage();
  const zh = language === "zh";

  return (
    <header className="site-nav-header">
      <div className="site-nav-inner">
        <Link className="site-nav-brand" href="/" aria-label={zh ? "LIUKER 首页" : "LIUKER home"}>
          LIUKER<span className="site-nav-brand-dot" aria-hidden="true">.</span>
        </Link>

        <nav className="site-nav-links" aria-label={zh ? "主导航" : "Main navigation"}>
          <Link href="/work" className="roll-trigger" aria-current={active === "work" ? "page" : undefined}>
            <RollText>{zh ? "作品" : "Work"}</RollText>
          </Link>
          <Link href="/#services" className="roll-trigger">
            <RollText>{zh ? "服务" : "Services"}</RollText>
          </Link>
          <Link href="/#about" className="roll-trigger">
            <RollText>{zh ? "关于" : "About"}</RollText>
          </Link>
        </nav>

        <div className="site-nav-actions">
          <SoundToggle variant="header" />
          <button
            type="button"
            className="site-nav-lang roll-trigger"
            onClick={() => setLanguage(zh ? "en" : "zh")}
            aria-label={zh ? "Switch to English" : "切换中文"}
          >
            <RollText>{zh ? "EN" : "中文"}</RollText>
          </button>
          {showThemeToggle ? <ThemeToggle /> : null}
          <Link
            href="/contact"
            className="site-nav-cta roll-trigger"
            aria-current={active === "contact" ? "page" : undefined}
          >
            <RollText>
              {zh ? "联系合作" : "Let’s talk"}
              <span aria-hidden="true">↗</span>
            </RollText>
          </Link>
        </div>
      </div>
    </header>
  );
}
