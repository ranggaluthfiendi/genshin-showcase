"use client";

import Link from "next/link";
import LiveVersion from "@/components/LiveVersion";
import SocialLinks from "@/components/SocialLinks";
import { useLanguage } from "@/components/LanguageProvider";
import { GearIcon, SparklesIcon } from "@/components/damage/ui";

export default function AboutPage() {
  const { t, locale } = useLanguage();

  const features = [
    {
      title: t("nav.damageLab"),
      href: "/",
      route: "DAMAGE MATH · SHOWCASE",
      badge: "CORE ENGINE",
      description:
        locale === "id"
          ? "Hitung damage nuking, formula DEF & RES musuh nyata, pengali talent per hit, penskalaan Base ATK Bennett, dan batas 20M damage cap."
          : "Nuke math for showcase hunters — real boss DEF & RES curves, talent multipliers, live Bennett Base ATK scaling, and the 20M damage cap.",
    },
    {
      title: locale === "id" ? "Konfigurasi Tim & Support" : "Team & Support Buff Stacks",
      href: "/",
      route: "UNIVERSAL PIPELINE",
      badge: "EQUIPMENT SCOPED",
      description:
        locale === "id"
          ? "Pipeline stat universal untuk Main DPS dan Support. Pasif senjata terisolasi hanya pada senjata yang terpasang, efek artefak 2pc/4pc, dan kustomisasi stat."
          : "Universal stat pipeline for DPS and Support members. Weapon passives strictly scoped to equipped items, 2pc/4pc artifact sets, and live custom overrides.",
    },
    {
      title: t("food.title"),
      href: "/",
      route: "BUFF PERSISTENCE",
      badge: "IN-GAME RULES",
      description:
        locale === "id"
          ? "Satu hidangan per kategori makanan (Serangan/Pertahanan/dll.) plus ramuan elemen pencocok DPS. Pengaturan tersimpan otomatis dan dapat diekspor/diimpor via JSON."
          : "One dish per category (ATK/DEF/etc.) plus element-matching potions. Buff stacks persist across refresh, save/load, and JSON export/import.",
    },
    {
      title: t("birthday.title"),
      href: "/birthdays",
      route: "MONTH BY MONTH",
      badge: "LIVE ROSTER",
      description:
        locale === "id"
          ? "Kalender ulang tahun semua karakter Genshin Impact bulanan — terhubung otomatis dengan data resmi dan hidangan spesial."
          : "Every playable character's birthday on a month-by-month calendar — auto-updated from live metadata with special dish details.",
    },
    {
      title: t("wishes.title"),
      href: "/wishes",
      route: "FATE, SIMULATED",
      badge: "RATES & PITY",
      description:
        locale === "id"
          ? "Tarik banner karakter, senjata, kronik, dan standar dengan rate asli Genshin, sistem soft & hard pity, Epitomized Path, dan Fate Points."
          : "Pull on character, weapon, chronicled, and standard banners with authentic Genshin rates, soft/hard pity, Epitomized Path, and Fate Points.",
    },
    {
      title: locale === "id" ? "Kalkulator Crit" : "Crit Damage Calculator",
      href: "/calculator",
      route: "PROBABILITY & AVERAGE",
      badge: "PURE MATH",
      description:
        locale === "id"
          ? "Hitung lonjakan damage crit, rata-rata ekspektasi per serangan berdasarkan Crit Rate, dan estimasi kejadian crit per jumlah hit."
          : "Turn non-crit damage into exact crit hits, calculate expected average per hit based on Crit Rate, and model crit frequency.",
    },
  ];

  const dataSources = [
    {
      name: "genshin-db API",
      url: "https://genshin-db-api.vercel.app/",
      role: locale === "id" ? "Metadata karakter, ulang tahun, elemen, dan wilayah" : "Character metadata, birthdays, visions, and regions",
    },
    {
      name: "lunaris.moe API",
      url: "https://api.lunaris.moe/",
      role: locale === "id" ? "Database karakter, senjata, dan stat dasar Lv90" : "Character and weapon roster with live Lv90 base stats",
    },
    {
      name: "EnkaNetwork & Project Amber",
      url: "https://enka.network/",
      role: locale === "id" ? "CDN aset potret, ikon avatar, dan splash art resmi" : "Official high-res character portrait, icon, and splash CDN",
    },
  ];

  const references = [
    {
      name: "Genshin Optimizer",
      url: "https://genshin-optimizer.com/",
      role:
        locale === "id"
          ? "Inspirasi dan tolok ukur UX dalam perancangan alat kalkulasi, pemodelan stat, dan arsitektur pengoptimalan tim Genshin Impact."
          : "Inspiration and UX benchmark for building mature Genshin Impact calculation tools, stat modeling, and optimization workflows.",
    },
    {
      name: "KeqingMains (KQM) Theorycrafting",
      url: "https://keqingmains.com/",
      role:
        locale === "id"
          ? "Referensi standar formula game: kurva resistansi piecewise, formula DEF penyerang vs musuh, dan koefisien reaksi elemental."
          : "Standard theorycrafting evidence for damage formulas: piecewise enemy RES scaling, DEF multipliers, and reaction coefficients.",
    },
  ];

  const acknowledgements = locale === "id" ? [
    "Hoyoverse atas penciptaan dunia Teyvat yang spektakuler dan penuh petualangan.",
    "Komunitas open-source dan pengembang API Genshin Impact yang menyediakan data yang selalu terbarui.",
    "Para pencipta konten showcase Bilibili, TikTok, dan YouTube yang menjadi inspirasi pengujian kalkulasi nuking.",
    "Seluruh Traveler dan pengunjung yang menggunakan platform ini.",
  ] : [
    "Hoyoverse for creating the rich, beautiful world of Teyvat and its memorable characters.",
    "The open-source community and Genshin API developers who maintain up-to-date game databases.",
    "Showcase creators across Bilibili, TikTok, and YouTube whose nuke setups inspire our calculation presets.",
    "All Travelers and visitors who use and share this platform.",
  ];

  return (
    <main className="relative min-h-[100dvh] overflow-x-clip pt-24 sm:pt-28 md:pt-32 pb-20">
      {/* BIG BACKGROUND TEXT */}
      <div className="absolute inset-x-0 top-0 z-[6] flex items-center justify-center pointer-events-none pt-16 md:pt-20">
        <div className="text-[24vw] md:text-[16vw] font-heading font-bold tracking-widest opacity-[0.07] animate-float select-none text-genshin-accent">
          ABOUT
        </div>
      </div>

      <div className="relative z-10 flex flex-col items-center px-3.5 sm:px-6 md:px-10 max-w-5xl mx-auto w-full min-w-0">
        {/* HEADER */}
        <header className="animate-fade-up mb-12 text-center max-w-3xl">
          <p className="flex items-center justify-center gap-3 text-[11px] md:text-xs tracking-[0.35em] uppercase text-theme-text-muted mb-4">
            <span className="w-8 h-px bg-theme-border-hover" />
            {t("about.subtitle")}
            <span className="w-8 h-px bg-theme-border-hover" />
          </p>
          <h1 className="text-4xl sm:text-5xl md:text-7xl font-bold tracking-wide font-heading">
            {t("about.title")}
          </h1>
          <div className="mt-6 flex items-center justify-center gap-4">
            <span className="w-2 h-2 bg-genshin-accent rounded-full animate-twinkle" />
            <span className="h-px w-24 bg-theme-border" />
            <span className="w-2 h-2 bg-genshin-accent rounded-full animate-twinkle" />
          </div>
        </header>

        {/* APPLICATION IDENTITY & PHILOSOPHY */}
        <section className="animate-fade-up space-y-5 text-sm md:text-base text-theme-text-secondary leading-relaxed text-center max-w-3xl mb-14">
          <p className="text-base md:text-lg text-theme-text font-medium leading-relaxed">
            {t("about.whatDesc")}
          </p>
          <p>
            {t("about.intro1")}
          </p>
          <p>
            {t("about.intro2")}
          </p>
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-genshin-accent/40 bg-genshin-accent-soft/30 text-xs text-genshin-accent font-medium">
            <span>Live Data Sync:</span>
            <LiveVersion className="font-bold underline" />
          </div>
        </section>

        {/* CORE FEATURES GRID */}
        <section className="mb-16 w-full">
          <div className="flex items-center justify-center gap-4 mb-8">
            <span className="w-2 h-2 bg-genshin-accent rounded-full animate-twinkle" />
            <h2 className="text-center text-xl md:text-3xl font-bold tracking-wide font-heading">
              {t("about.featuresTitle")}
            </h2>
            <span className="w-2 h-2 bg-genshin-accent rounded-full animate-twinkle" />
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
            {features.map((f) => (
              <Link
                key={f.title}
                href={f.href}
                className="genshin-frame group bg-theme-card/60 backdrop-blur-sm p-6 text-left transition-all duration-300 hover:shadow-lg hover:shadow-genshin-gold/10 border hover:border-genshin-gold/60 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-genshin-accent/15 text-genshin-accent border border-genshin-accent/30 tracking-widest uppercase">
                      {f.badge}
                    </span>
                    <span className="shrink-0 w-6 h-6 flex items-center justify-center border border-genshin-border text-genshin-accent opacity-60 group-hover:opacity-100 group-hover:border-genshin-accent transition text-xs">
                      →
                    </span>
                  </div>
                  <h3 className="font-heading text-xl font-bold tracking-wide group-hover:text-genshin-accent transition mb-2">
                    {f.title}
                  </h3>
                  <p className="text-xs md:text-sm text-theme-text-secondary leading-relaxed">
                    {f.description}
                  </p>
                </div>
                <p className="mt-4 pt-3 border-t border-theme-border text-[9px] tracking-[0.25em] uppercase text-theme-text-muted">
                  {f.route}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* CALCULATION ENGINE & GAME MECHANICS */}
        <section className="genshin-frame bg-theme-card/60 backdrop-blur-sm p-6 md:p-8 w-full mb-12 border border-theme-border">
          <div className="flex items-center gap-3 mb-4">
            <GearIcon className="w-6 h-6 text-genshin-accent shrink-0" />
            <h2 className="text-lg md:text-2xl font-bold font-heading tracking-wide">
              {t("about.engineTitle")}
            </h2>
          </div>
          <p className="text-sm text-theme-text-secondary leading-relaxed mb-6">
            {t("about.engineDesc")}
          </p>

          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-4 text-left">
            <div className="p-3 bg-theme-bg/60 border border-theme-border rounded">
              <span className="block text-xs font-bold text-genshin-accent mb-1 uppercase tracking-wider">
                DEF Multiplier
              </span>
              <p className="text-[11px] text-theme-text-muted leading-relaxed">
                Piecewise attacker vs defender level formula with defense shred caps.
              </p>
            </div>
            <div className="p-3 bg-theme-bg/60 border border-theme-border rounded">
              <span className="block text-xs font-bold text-genshin-accent mb-1 uppercase tracking-wider">
                RES Multiplier
              </span>
              <p className="text-[11px] text-theme-text-muted leading-relaxed">
                KQM standard 3-region piecewise curve (negative, 0-75%, and &gt;75%).
              </p>
            </div>
            <div className="p-3 bg-theme-bg/60 border border-theme-border rounded">
              <span className="block text-xs font-bold text-genshin-accent mb-1 uppercase tracking-wider">
                Elemental Reactions
              </span>
              <p className="text-[11px] text-theme-text-muted leading-relaxed">
                Amplifying (Vaporize, Melt), Additive (Aggravate, Spread), and Transformative.
              </p>
            </div>
            <div className="p-3 bg-theme-bg/60 border border-theme-border rounded">
              <span className="block text-xs font-bold text-genshin-accent mb-1 uppercase tracking-wider">
                Support Pipeline
              </span>
              <p className="text-[11px] text-theme-text-muted leading-relaxed">
                Dynamic equipment scoping, live Bennett Base ATK scaling, and team buff stacks.
              </p>
            </div>
          </div>
        </section>

        {/* INSPIRATION & REFERENCES */}
        <section className="genshin-frame bg-theme-card/60 backdrop-blur-sm p-6 md:p-8 w-full mb-12 border border-theme-border">
          <div className="flex items-center gap-3 mb-4">
            <SparklesIcon className="w-6 h-6 text-genshin-gold shrink-0" />
            <h2 className="text-lg md:text-2xl font-bold font-heading tracking-wide">
              {t("about.referencesTitle")}
            </h2>
          </div>
          <p className="text-sm text-theme-text-secondary leading-relaxed mb-6">
            {t("about.referencesDesc")}
          </p>

          <div className="grid sm:grid-cols-2 gap-4">
            {references.map((ref) => (
              <a
                key={ref.name}
                href={ref.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-4 bg-theme-bg/60 border border-theme-border hover:border-genshin-accent transition rounded group"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-bold text-sm text-theme-text group-hover:text-genshin-accent transition">
                    {ref.name}
                  </span>
                  <span className="text-xs text-genshin-accent">↗</span>
                </div>
                <p className="text-xs text-theme-text-secondary leading-relaxed">
                  {ref.role}
                </p>
              </a>
            ))}
          </div>
        </section>

        {/* DATA SOURCES & APIS */}
        <section className="genshin-frame bg-theme-card/60 backdrop-blur-sm p-6 md:p-8 w-full mb-12 border border-theme-border">
          <div className="flex items-center gap-3 mb-4">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6 text-genshin-gold shrink-0">
              <ellipse cx="12" cy="5" rx="9" ry="3" />
              <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
              <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
            </svg>
            <h2 className="text-lg md:text-2xl font-bold font-heading tracking-wide">
              {t("about.dataTitle")}
            </h2>
          </div>
          <p className="text-sm text-theme-text-secondary leading-relaxed mb-6">
            {t("about.dataDesc")}
          </p>

          <div className="grid sm:grid-cols-3 gap-4">
            {dataSources.map((ds) => (
              <a
                key={ds.name}
                href={ds.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-4 bg-theme-bg/60 border border-theme-border hover:border-genshin-gold transition rounded group"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="font-bold text-xs text-theme-text group-hover:text-genshin-gold transition">
                    {ds.name}
                  </span>
                  <span className="text-xs text-genshin-gold">↗</span>
                </div>
                <p className="text-[11px] text-theme-text-muted leading-relaxed">
                  {ds.role}
                </p>
              </a>
            ))}
          </div>
        </section>

        {/* SPECIAL THANKS & ACKNOWLEDGEMENTS */}
        <section className="genshin-frame bg-theme-card/60 backdrop-blur-sm p-6 md:p-8 w-full mb-12 border border-theme-border text-left">
          <div className="flex items-center gap-3 mb-6">
            <span className="text-genshin-accent animate-starSpin inline-block">★</span>
            <h2 className="text-lg md:text-2xl font-bold font-heading tracking-wide">
              {t("about.thanksTitle")}
            </h2>
          </div>
          <ul className="space-y-3 max-w-2xl">
            {acknowledgements.map((item, i) => (
              <li key={i} className="flex items-start gap-3 text-sm text-theme-text-secondary">
                <span className="mt-1.5 shrink-0 w-1.5 h-1.5 rotate-45 bg-genshin-gold inline-block" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* CONNECT & SOCIALS */}
        <section className="genshin-frame bg-theme-card/60 backdrop-blur-sm px-6 md:px-10 py-8 w-full mb-12 text-center border border-theme-border">
          <h2 className="text-lg md:text-2xl font-bold font-heading tracking-wide mb-3">
            {locale === "id" ? "Hubungi & Sapa" : "Say Hello"}
          </h2>
          <p className="mb-6 text-sm text-theme-text-secondary leading-relaxed">
            {locale === "id"
              ? "Dibuat oleh Rangga — ikuti pembaruan atau sekadar mampir menyapa."
              : "Made by Rangga — follow along or just drop by to say hi."}
          </p>
          <SocialLinks />
        </section>

        {/* DISCLAIMER & COPYRIGHT */}
        <section className="border border-theme-border/60 bg-theme-bg/40 p-6 rounded-lg text-center max-w-3xl mb-8">
          <p className="font-heading text-lg tracking-widest text-genshin-accent mb-2">
            {locale === "id" ? "Semoga angin memandumu dengan selamat." : "May the winds carry you safely."}
          </p>
          <p className="text-[11px] text-theme-text-muted leading-relaxed">
            {t("about.disclaimerDesc")}
          </p>
        </section>

        {/* FOOTER */}
        <footer className="pt-8 w-full border-t border-theme-border/40">
          <div className="flex flex-col md:flex-row items-center justify-between gap-2 opacity-60 text-[11px] tracking-widest text-theme-text-muted text-center">
            <span>LUNETTE GALLERY</span>
            <span className="hidden md:block">
              NEXT.JS · TYPESCRIPT · NOT AFFILIATED WITH HOYOVERSE
            </span>
            <span>MADE WITH ★</span>
          </div>
        </footer>
      </div>
    </main>
  );
}
