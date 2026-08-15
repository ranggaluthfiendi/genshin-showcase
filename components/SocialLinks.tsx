"use client";

import { useState } from "react";

const GITHUB_URL = "https://github.com/ranggaluthfiendi";
const TIKTOK_URL = "https://www.tiktok.com/@ranggaluthfiendi";
const DISCORD_USERNAME = "rang.rangrang";

function GithubIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden>
      <path d="M12 .5C5.73.5.5 5.73.5 12a11.5 11.5 0 0 0 7.86 10.91c.58.11.79-.25.79-.56v-1.96c-3.2.7-3.87-1.54-3.87-1.54-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.24 2.76.12 3.05.74.81 1.18 1.83 1.18 3.09 0 4.42-2.69 5.39-5.25 5.68.41.35.77 1.05.77 2.12v3.15c0 .31.21.68.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5Z" />
    </svg>
  );
}

function TiktokIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden>
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.59c.27 0 .53.04.77.12V9.77a5.72 5.72 0 0 0-.77-.05 5.68 5.68 0 1 0 5.68 5.68V9.77a7.35 7.35 0 0 0 4.3 1.38V8.06a4.3 4.3 0 0 1-3.24-2.24Z" />
    </svg>
  );
}

function DiscordIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden>
      <path d="M20.32 4.37a19.8 19.8 0 0 0-4.9-1.52.07.07 0 0 0-.08.04c-.21.38-.44.87-.6 1.26a18.3 18.3 0 0 0-5.48 0 12.6 12.6 0 0 0-.61-1.26.08.08 0 0 0-.08-.04 19.75 19.75 0 0 0-4.9 1.52.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06c0 .02.01.04.03.05a19.9 19.9 0 0 0 6 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.11 13 13 0 0 1-1.87-.9.08.08 0 0 1-.01-.12c.13-.1.25-.2.37-.3a.07.07 0 0 1 .08-.01c3.93 1.8 8.18 1.8 12.06 0a.07.07 0 0 1 .08.01c.12.1.25.2.37.3a.08.08 0 0 1-.01.13 12.4 12.4 0 0 1-1.88.9.08.08 0 0 0-.04.11c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.84 19.84 0 0 0 6.01-3.03.08.08 0 0 0 .03-.05c.5-5.18-.84-9.67-3.55-13.66a.06.06 0 0 0-.03-.03ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.15-1.08-2.15-2.42 0-1.33.95-2.42 2.15-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Z" />
    </svg>
  );
}

export default function SocialLinks() {
  const [copied, setCopied] = useState(false);

  const copyDiscord = async () => {
    try {
      await navigator.clipboard.writeText(DISCORD_USERNAME);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="flex flex-col sm:flex-row items-stretch justify-center gap-3">
      <a
        href={GITHUB_URL}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-3 border border-theme-border px-5 py-3 text-sm transition-all duration-300 hover:border-genshin-accent hover:text-genshin-accent group"
      >
        <span className="text-theme-text-muted group-hover:text-genshin-accent">
          <GithubIcon />
        </span>
        <span className="flex flex-col items-start">
          <span className="text-[9px] tracking-[0.3em] uppercase text-theme-text-muted">
            GitHub
          </span>
          <span className="text-theme-text font-semibold">ranggaluthfiendi</span>
        </span>
      </a>

      <a
        href={TIKTOK_URL}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-3 border border-theme-border px-5 py-3 text-sm transition-all duration-300 hover:border-genshin-accent hover:text-genshin-accent group"
      >
        <span className="text-theme-text-muted group-hover:text-genshin-accent">
          <TiktokIcon />
        </span>
        <span className="flex flex-col items-start">
          <span className="text-[9px] tracking-[0.3em] uppercase text-theme-text-muted">
            TikTok
          </span>
          <span className="text-theme-text font-semibold">@ranggaluthfiendi</span>
        </span>
      </a>

      <button
        onClick={copyDiscord}
        className="flex items-center gap-3 border border-theme-border px-5 py-3 text-sm transition-all duration-300 hover:border-genshin-accent hover:text-genshin-accent group cursor-pointer"
        title="Click to copy"
      >
        <span className="text-theme-text-muted group-hover:text-genshin-accent">
          <DiscordIcon />
        </span>
        <span className="flex flex-col items-start">
          <span className="text-[9px] tracking-[0.3em] uppercase text-theme-text-muted">
            Discord
          </span>
          <span className="text-theme-text font-semibold">
            {copied ? "Copied!" : "rang.rangrang"}
          </span>
        </span>
      </button>
    </div>
  );
}
