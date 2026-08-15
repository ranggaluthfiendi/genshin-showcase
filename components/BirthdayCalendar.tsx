"use client";

import { useEffect, useMemo, useState } from "react";
import type { GenshinCharacter } from "@/lib/genshin";
import Dropdown from "@/components/ui/Dropdown";
import { useLanguage } from "@/components/LanguageProvider";
import { ElementIcon } from "@/components/damage/ui";

type CharacterData = GenshinCharacter & {
  birthdayDay: number;
  birthdayMonth: number;
};

const monthNamesEn = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const monthNamesId = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

const weekdayLabelsEn = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const weekdayLabelsId = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

const visionColors: Record<string, string> = {
  Pyro: "#ff5335",
  Hydro: "#4fc2f7",
  Electro: "#c05cef",
  Cryo: "#8adce8",
  Anemo: "#6ae2d9",
  Geo: "#f5c34d",
  Dendro: "#8ae25a",
  Aloy: "#c8c8c8",
};

function parseBirthday(birthday: string): { day: number; month: number } | null {
  const match = /0000-(\d{2})-(\d{2})/.exec(birthday);
  if (!match) return null;
  return { month: parseInt(match[1], 10), day: parseInt(match[2], 10) };
}

export default function BirthdayCalendar() {
  const { t, locale } = useLanguage();
  const monthNames = locale === "id" ? monthNamesId : monthNamesEn;
  const weekdayLabels = locale === "id" ? weekdayLabelsId : weekdayLabelsEn;

  const [characters, setCharacters] = useState<CharacterData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const todayMonth = now.getMonth() + 1;
  const todayDay = now.getDate();

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/characters", { cache: "no-store" });
        if (!res.ok) throw new Error(`API error: ${res.status}`);
        const json = await res.json();

        if (json.error) throw new Error(json.error);

        const withBirthday = (json.data as GenshinCharacter[])
          .map((c): CharacterData | null => {
            const bd = parseBirthday(c.birthday);
            if (!bd) return null;
            return { ...c, birthdayDay: bd.day, birthdayMonth: bd.month };
          })
          .filter((c): c is CharacterData => c !== null);

        if (cancelled) return;
        setCharacters(withBirthday);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load characters");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const byDay = useMemo(() => {
    const map = new Map<number, CharacterData[]>();
    for (const c of characters) {
      if (c.birthdayMonth !== viewMonth + 1) continue;
      const list = map.get(c.birthdayDay) ?? [];
      list.push(c);
      map.set(c.birthdayDay, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return map;
  }, [characters, viewMonth]);

  const daysInMonth = useMemo(
    () => new Date(viewYear, viewMonth + 1, 0).getDate(),
    [viewYear, viewMonth]
  );

  // 0 = Sunday → convert to Monday-first offset
  const firstWeekdayOffset = useMemo(
    () => (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7,
    [viewYear, viewMonth]
  );

  const cells: (number | null)[] = useMemo(() => {
    const result: (number | null)[] = Array(firstWeekdayOffset).fill(null);
    for (let d = 1; d <= daysInMonth; d++) result.push(d);
    while (result.length % 7 !== 0) result.push(null);
    return result;
  }, [firstWeekdayOffset, daysInMonth]);

  const changeMonth = (delta: number) => {
    setSelectedDay(null);
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 0) {
      m = 11;
      y -= 1;
    } else if (m > 11) {
      m = 0;
      y += 1;
    }
    setViewMonth(m);
    setViewYear(y);
  };

  const goToday = () => {
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDay(null);
  };

  // Quick-jump filters so users don't have to step through every month/year.
  const currentYear = now.getFullYear();
  const yearOptions = Array.from({ length: currentYear - 2020 + 1 }, (_, i) => {
    const y = String(currentYear - i);
    return { value: y, label: y };
  });
  const monthOptions = monthNames.map((name, i) => ({
    value: String(i),
    label: name,
  }));

  const jumpToMonth = (v: string) => {
    setSelectedDay(null);
    setViewMonth(parseInt(v, 10));
  };
  const jumpToYear = (v: string) => {
    setSelectedDay(null);
    setViewYear(parseInt(v, 10));
  };

  const selectedBirthdays = useMemo(
    () =>
      selectedDay === null ? [] : (byDay.get(selectedDay) ?? []),
    [selectedDay, byDay]
  );

  const totalThisMonth = useMemo(
    () => characters.filter((c) => c.birthdayMonth === viewMonth + 1).length,
    [characters, viewMonth]
  );

  return (
    <main className="relative min-h-[100dvh] overflow-x-clip pt-24 sm:pt-28 md:pt-32 pb-20">
      {/* BIG BACKGROUND TEXT */}
      <div className="absolute inset-x-0 top-0 z-[6] flex items-center justify-center pointer-events-none pt-16 md:pt-20">
        <div className="text-[24vw] md:text-[16vw] font-heading font-bold tracking-widest opacity-[0.07] animate-float select-none text-genshin-accent">
          BIRTHDAYS
        </div>
      </div>

      <div className="relative z-10 max-w-7xl mx-auto w-full min-w-0 px-3.5 sm:px-6 md:px-10 lg:px-14">
        {/* HEADER */}
        <header className="animate-fade-up mb-10">
          <p className="flex items-center gap-3 text-[11px] md:text-xs tracking-[0.35em] uppercase text-theme-text-muted mb-4">
            <span className="w-8 h-px bg-theme-border-hover" />
            Live Data · Genshin Impact
          </p>
          <h1 className="text-4xl sm:text-5xl md:text-7xl font-bold tracking-wide font-heading">
            {t("birthday.title")}
          </h1>
          <p className="mt-4 max-w-xl text-theme-text-secondary leading-relaxed text-sm md:text-base">
            {t("birthday.desc")}
          </p>
        </header>

        {/* STATUS */}
        {error && (
          <div className="mb-10 border border-theme-border bg-theme-card px-5 py-4 text-sm text-theme-text-secondary">
            <span className="text-genshin-accent">⚠</span> Failed to load data:{" "}
            {error}. Please try again later.
          </div>
        )}

        {loading && (
          <div className="mb-8">
            {/* Toolbar skeleton */}
            <div className="flex items-center justify-between px-4 md:px-6 py-4 border border-theme-border">
              <div className="skeleton w-24 h-9" />
              <div className="space-y-2 text-center">
                <div className="skeleton w-48 h-6" />
                <div className="skeleton w-28 h-3 mx-auto" />
              </div>
              <div className="skeleton w-24 h-9" />
            </div>
            {/* Weekday header skeleton */}
            <div className="grid grid-cols-7 border-x border-theme-border">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="skeleton h-8 mx-1 my-2" />
              ))}
            </div>
            {/* Day grid skeleton */}
            <div className="grid grid-cols-7 border-b border-theme-border">
              {Array.from({ length: 35 }).map((_, i) => (
                <div
                  key={i}
                  className="skeleton min-h-[72px] md:min-h-[96px] mx-1 my-1"
                />
              ))}
            </div>
            {/* Overview cards skeleton */}
            <div className="mt-10 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="skeleton aspect-[3/4]" />
              ))}
            </div>
          </div>
        )}

        {!loading && !error && (
          <>
            {/* ===== CALENDAR ===== */}
            <section className="genshin-frame animate-fade-up bg-theme-card/60 backdrop-blur-sm">
              {/* Toolbar */}
              <div className="flex flex-wrap items-center gap-3 px-4 md:px-6 py-4 border-b border-theme-border">
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Dropdown
                    label={t("birthday.monthNav")}
                    options={monthOptions}
                    value={String(viewMonth)}
                    onChange={jumpToMonth}
                    minWidth={150}
                  />
                  <Dropdown
                    label={t("birthday.yearNav")}
                    options={yearOptions}
                    value={String(viewYear)}
                    onChange={jumpToYear}
                    minWidth={120}
                  />
                </div>

                <button
                  onClick={() => changeMonth(-1)}
                  className="flex items-center gap-2 px-3 py-2 text-sm text-theme-text-secondary hover:text-theme-text border border-theme-border hover:border-theme-border-hover transition cursor-pointer"
                  aria-label="Previous month"
                >
                  <span className="text-base leading-none">←</span>
                  <span className="hidden md:inline text-xs tracking-widest">PREV</span>
                </button>

                <div className="flex-1 text-center min-w-[180px]">
                  <h2 className="text-xl md:text-2xl font-bold font-heading tracking-wide">
                    {monthNames[viewMonth]}{" "}
                    <span className="text-genshin-accent">{viewYear}</span>
                  </h2>
                  <p className="text-[10px] md:text-[11px] tracking-widest uppercase text-theme-text-muted mt-1">
                    {totalThisMonth} birthday{totalThisMonth === 1 ? "" : "s"}
                  </p>
                </div>

                <button
                  onClick={() => changeMonth(1)}
                  className="flex items-center gap-2 px-3 py-2 text-sm text-theme-text-secondary hover:text-theme-text border border-theme-border hover:border-theme-border-hover transition cursor-pointer"
                  aria-label="Next month"
                >
                  <span className="hidden md:inline text-xs tracking-widest">NEXT</span>
                  <span className="text-base leading-none">→</span>
                </button>
              </div>

              {/* Weekday header */}
              <div className="grid grid-cols-7 border-b border-theme-border">
                {weekdayLabels.map((label) => (
                  <div
                    key={label}
                    className="px-1 py-2 text-center text-[10px] md:text-xs tracking-[0.2em] uppercase text-theme-text-muted"
                  >
                    {label}
                  </div>
                ))}
              </div>

              {/* Day grid */}
              <div className="grid grid-cols-7">
                {cells.map((day, i) => {
                  const isToday =
                    day !== null &&
                    day === todayDay &&
                    viewMonth === todayMonth - 1 &&
                    viewYear === now.getFullYear();
                  const birthdays = day === null ? [] : (byDay.get(day) ?? []);
                  const isSelected = day !== null && day === selectedDay;

                  return (
                    <button
                      key={i}
                      disabled={day === null}
                      onClick={() => setSelectedDay(day)}
                      className={`relative min-h-[72px] md:min-h-[96px] p-1 md:p-2 text-left border-b border-r border-theme-border/60 transition-all duration-200 cursor-pointer ${
                        day === null
                          ? "bg-transparent cursor-default"
                          : "hover:bg-theme-hover"
                      } ${
                        isToday
                          ? "bg-genshin-accent-soft ring-1 ring-inset ring-genshin-accent/60"
                          : ""
                      } ${isSelected ? "bg-theme-hover" : ""}`}
                    >
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 md:w-7 md:h-7 text-xs md:text-sm ${
                          isToday
                            ? "bg-genshin-accent text-theme-bg font-bold"
                            : "text-theme-text-secondary"
                        }`}
                      >
                        {day ?? ""}
                      </span>

                      {birthdays.length > 0 && (
                        <div className="mt-1 flex items-center gap-0.5 md:gap-1">
                          <div className="flex -space-x-2 md:-space-x-1">
                            {birthdays.slice(0, 3).map((c) => (
                              <img
                                key={c.id}
                                src={c.icon}
                                alt={c.name}
                                title={c.name}
                                loading="lazy"
                                onError={(e) => {
                                  e.currentTarget.onerror = null;
                                  e.currentTarget.src = "";
                                  e.currentTarget.style.visibility = "hidden";
                                }}
                                className="w-5 h-5 md:w-7 md:h-7 rounded-full object-cover border border-theme-border bg-theme-bg"
                              />
                            ))}
                          </div>
                          {birthdays.length > 3 && (
                            <span className="text-[9px] md:text-[10px] text-theme-text-muted tracking-wider">
                              +{birthdays.length - 3}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 md:px-6 py-3 text-[10px] md:text-[11px] tracking-widest uppercase text-theme-text-muted">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 bg-genshin-accent" /> Today
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-theme-bg-secondary border border-theme-border" />{" "}
                    Birthday
                  </span>
                </div>
                <button
                  onClick={goToday}
                  className="text-genshin-accent hover:text-theme-text transition cursor-pointer"
                >
                  Jump to today
                </button>
              </div>
            </section>

            {/* ===== SELECTED DAY DETAIL ===== */}
            <section className="mt-10">
              {selectedDay === null ? (
                <div className="flex items-center gap-3 text-theme-text-muted text-sm">
                  <span className="w-2 h-2 bg-genshin-accent rounded-full animate-twinkle" />
                  Select a day on the calendar to see who celebrates their
                  birthday.
                </div>
              ) : selectedBirthdays.length === 0 ? (
                <div className="flex items-center gap-3 text-theme-text-muted text-sm">
                  <span className="w-2 h-2 rounded-full bg-theme-border-hover" />
                  {monthNames[viewMonth]} {selectedDay} — no birthdays on this
                  day.
                </div>
              ) : (
                <>
                  <h3 className="flex items-center gap-3 text-lg md:text-2xl font-bold tracking-wide mb-6">
                    <span className="w-2 h-2 bg-genshin-accent rounded-full animate-twinkle" />
                    {monthNames[viewMonth]} {selectedDay} —{" "}
                    {selectedBirthdays.length}{" "}
                    {selectedBirthdays.length === 1 ? "Birthday" : "Birthdays"}
                  </h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
                    {selectedBirthdays.map((c) => (
                      <CharCard key={c.id} character={c} highlight />
                    ))}
                  </div>
                </>
              )}
            </section>

            {/* ===== MONTH OVERVIEW ===== */}
            <section className="mt-16">
              <div className="flex items-center gap-4 mb-6">
                <h2 className="text-xl md:text-3xl font-bold tracking-wide font-heading">
                  {monthNames[viewMonth]} Overview
                </h2>
                <div className="h-px flex-1 bg-theme-border" />
                <span className="text-xs tracking-widest text-theme-text-muted">
                  {totalThisMonth} {totalThisMonth === 1 ? "CHARACTER" : "CHARACTERS"}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
                {characters
                  .filter((c) => c.birthdayMonth === viewMonth + 1)
                  .sort((a, b) => a.birthdayDay - b.birthdayDay)
                  .map((c) => (
                    <CharCard key={c.id} character={c} />
                  ))}
              </div>

              {totalThisMonth === 0 && (
                <p className="text-theme-text-muted text-sm">
                  No characters celebrate birthdays this month.
                </p>
              )}
            </section>

            {/* FOOTER */}
            <footer className="pt-12">
              <div className="flex items-center justify-between opacity-60 text-[11px] tracking-widest text-theme-text-muted">
                <span>LUNETTE GALLERY</span>
                <span className="hidden md:block">
                  DATA © LUNARIS.MOE + GENSHIN-DB + ENKA · NOT AFFILIATED WITH HOYOVERSE
                </span>
                <span>{characters.length} CHARACTERS</span>
              </div>
            </footer>
          </>
        )}
      </div>
    </main>
  );
}

function CharCard({
  character,
  highlight = false,
}: {
  character: CharacterData;
  highlight?: boolean;
}) {
  const { locale } = useLanguage();
  const monthNames = locale === "id" ? monthNamesId : monthNamesEn;
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const color = visionColors[character.vision] ?? "#c8c8c8";
  const rarity = "★".repeat(character.rarity);

  return (
    <div
      className={`genshin-frame group relative transition-all duration-300 ${
        highlight
          ? "bg-genshin-accent-soft"
          : "bg-theme-card hover:shadow-lg hover:shadow-genshin-gold/10"
      }`}
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-theme-bg-secondary">
        <img
          src={character.portrait}
          alt={character.name}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => {
            setErrored(true);
            setLoaded(true);
          }}
          className={`w-full h-full object-cover transition duration-700 group-hover:scale-[1.05] ${
            loaded && !errored ? "opacity-100" : "opacity-0"
          }`}
        />
        {(!loaded || errored) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-theme-text-muted text-xs tracking-widest">
            {errored ? (
              <>
                <span className="text-genshin-gold text-2xl">◆</span>
                <span className="text-theme-text-secondary font-semibold">
                  {character.name}
                </span>
              </>
            ) : (
              "LOADING"
            )}
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-80" />

        <div
          className="absolute top-3 left-3 flex items-center gap-1.5 px-2 py-0.5 rounded-full backdrop-blur-md border"
          style={{ borderColor: `${color}66`, backgroundColor: "rgba(0,0,0,0.65)" }}
        >
          <ElementIcon element={character.vision} size={14} />
          <span className="text-[10px] font-semibold tracking-wider uppercase" style={{ color }}>
            {character.vision}
          </span>
        </div>

        <span className="absolute top-3 right-3 text-[10px] tracking-widest text-genshin-gold drop-shadow">
          {rarity}
        </span>
      </div>

      <div className="p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold text-base md:text-lg truncate">
            {character.name}
          </h3>
          <span
            className="shrink-0 text-[11px] tracking-widest text-theme-text-muted"
            style={{ color }}
          >
            {monthNames[character.birthdayMonth - 1].slice(0, 3)}{" "}
            {String(character.birthdayDay).padStart(2, "0")}
          </span>
        </div>

        <div className="mt-2 flex items-center gap-2 text-[11px] tracking-widest uppercase text-theme-text-muted">
          <span className="truncate">{character.nation || "Teyvat"}</span>
          <span className="w-1 h-1 rounded-full bg-theme-border-hover shrink-0" />
          <span className="truncate">{character.weapon}</span>
        </div>
      </div>
    </div>
  );
}
