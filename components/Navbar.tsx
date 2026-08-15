"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "@/components/ThemeProvider";
import { useLanguage } from "@/components/LanguageProvider";
import VersionBadge from "@/components/VersionBadge";

const links = [
  { href: "/damage", key: "nav.damageLab", label: "Damage Lab" },
  { href: "/birthdays", key: "nav.birthdays", label: "Birthdays" },
  { href: "/wishes", key: "nav.wishes", label: "Wishes" },
  { href: "/about", key: "nav.about", label: "About" },
];

export default function Navbar() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { locale, setLocale, t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);

  const toggleLanguage = () => {
    setLocale(locale === "en" ? "id" : "en");
  };

  const currentLink = links.find((link) => link.href === pathname);
  const pageLabel = currentLink ? t(currentLink.key) : "Home";

  return (
    <nav className="genshin-nav fixed top-0 inset-x-0 z-50 flex items-center justify-between gap-4 px-4 md:px-20 py-4">
      <Link
        href="/"
        className="group flex items-center gap-3 cursor-pointer"
      >
        <span className="relative flex items-center justify-center">
          <Star />
        </span>
        <span className="font-heading text-lg md:text-xl tracking-widest genshin-gold-text transition group-hover:brightness-110">
          LUNETTE
        </span>
        <span className="hidden lg:block h-4 w-px bg-theme-border-hover" />
        <span className="hidden lg:block text-[10px] tracking-[0.35em] uppercase text-theme-text-muted">
          {pageLabel}
        </span>
      </Link>

      {/* desktop links */}
      <div className="hidden md:flex min-w-0 flex-1 items-center justify-end gap-1 md:gap-2">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`relative shrink-0 px-2.5 md:px-4 py-2 text-[11px] md:text-sm tracking-[0.2em] uppercase transition cursor-pointer ${
              pathname === link.href
                ? "text-theme-text"
                : "text-theme-text-muted hover:text-theme-text"
            }`}
          >
            {t(link.key)}
            <span
              className={`absolute left-0 bottom-0 h-px bg-genshin-accent transition-all duration-300 ${
                pathname === link.href ? "w-full" : "w-0"
              }`}
            />
          </Link>
        ))}

        <VersionBadge />

        {/* Language Switcher */}
        <button
          onClick={toggleLanguage}
          aria-label="Toggle language"
          className="ml-1 shrink-0 flex items-center gap-1.5 px-2.5 py-2 text-xs md:text-sm font-bold tracking-wider text-theme-text border border-theme-border hover:border-theme-border-hover hover:bg-theme-bg-secondary/40 transition cursor-pointer rounded"
          title={locale === "en" ? "Ganti ke Bahasa Indonesia" : "Switch to English"}
        >
          <span>{locale === "en" ? "🇺🇸 EN" : "🇮🇩 ID"}</span>
        </button>

        {/* Theme Switcher */}
        <button
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="ml-1 shrink-0 flex items-center gap-2 px-2.5 md:px-3 py-2 text-xs md:text-sm tracking-widest text-theme-text-muted hover:text-theme-text border border-theme-border hover:border-theme-border-hover transition cursor-pointer rounded"
        >
          <span className="hidden lg:inline">
            {theme === "dark" ? t("nav.themeLight") : t("nav.themeDark")}
          </span>
          {theme === "dark" ? (
            <SunIcon />
          ) : (
            <MoonIcon />
          )}
        </button>
      </div>

      {/* mobile controls: language + theme + hamburger */}
      <div className="flex items-center gap-2 md:hidden">
        <button
          onClick={toggleLanguage}
          aria-label="Toggle language"
          className="px-2 py-1.5 text-xs font-bold text-theme-text border border-theme-border hover:border-theme-border-hover transition cursor-pointer rounded"
        >
          {locale === "en" ? "EN" : "ID"}
        </button>
        <button
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="flex items-center gap-2 px-2.5 py-2 text-sm text-theme-text-muted hover:text-theme-text border border-theme-border hover:border-theme-border-hover transition cursor-pointer rounded"
        >
          {theme === "dark" ? <SunIcon /> : <MoonIcon />}
        </button>
        <button
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
          className="flex flex-col items-center justify-center gap-1 w-9 h-9 border border-theme-border hover:border-theme-border-hover transition cursor-pointer text-theme-text-muted"
        >
          <span
            className={`block h-0.5 w-4 bg-current transition-transform duration-200 ${
              menuOpen ? "translate-y-1.5 rotate-45" : ""
            }`}
          />
          <span
            className={`block h-0.5 w-4 bg-current transition-opacity duration-200 ${
              menuOpen ? "opacity-0" : ""
            }`}
          />
          <span
            className={`block h-0.5 w-4 bg-current transition-transform duration-200 ${
              menuOpen ? "-translate-y-1.5 -rotate-45" : ""
            }`}
          />
        </button>
      </div>

      {/* mobile drawer */}
      {menuOpen && (
        <div className="md:hidden absolute inset-x-0 top-full z-40 border-b border-theme-border bg-theme-bg/95 backdrop-blur px-4 py-4 genshin-nav shadow-2xl animate-fade-up">
          <div className="flex flex-col gap-1">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className={`px-3 py-3 text-sm tracking-[0.2em] uppercase transition cursor-pointer rounded ${
                  pathname === link.href
                    ? "text-genshin-accent bg-genshin-accent-soft/20 font-bold"
                    : "text-theme-text-secondary hover:text-theme-text hover:bg-theme-bg-secondary/40"
                }`}
              >
                {t(link.key)}
              </Link>
            ))}
            <div className="mt-2 px-3 py-2 border-t border-theme-border-light flex items-center justify-between">
              <VersionBadge />
              <span className="text-[10px] text-theme-text-muted tracking-widest uppercase">
                LUNETTE
              </span>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}

function Star() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 60 60"
      className="text-genshin-accent animate-starSpin"
    >
      <path
        d="M30 5L34 20L50 30L34 40L30 55L26 40L10 30L26 20L30 5Z"
        fill="currentColor"
      />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}