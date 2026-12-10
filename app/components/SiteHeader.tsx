"use client";

import Link from "next/link";
import { useLanguage } from "../language";
import { ThemeToggle } from "../theme";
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
          <Link href="/work" aria-current={active === "work" ? "page" : undefined}>
            {zh ? "作品" : "Work"}
          </Link>
          <Link href="/#services">{zh ? "服务" : "Services"}</Link>
          <Link href="/#about">{zh ? "关于" : "About"}</Link>
        </nav>

        <div className="site-nav-actions">
          <button
            type="button"
            className="site-nav-lang"
            onClick={() => setLanguage(zh ? "en" : "zh")}
            aria-label={zh ? "Switch to English" : "切换中文"}
          >
            {zh ? "EN" : "中文"}
          </button>
          {showThemeToggle ? <ThemeToggle /> : null}
          <Link
            href="/contact"
            className="site-nav-cta"
            aria-current={active === "contact" ? "page" : undefined}
          >
            {zh ? "联系合作" : "Let’s talk"}
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
