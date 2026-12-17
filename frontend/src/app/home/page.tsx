"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { useSync } from "@/context/SyncContext";
import { ActiveSessionSummary, apiFetch, UserProfile } from "@/lib/api";
import { detectDeviceType, formatClock } from "@/lib/format";

interface ExamModuleItem {
  id: string;
  title: string;
  short_title: string;
  skill: "listening" | "reading" | "grammar" | "writing";
  exam_type: "TOEIC" | "EXIT_EXAM";
  est_minutes: number;
  featured_active: boolean;
  mastery_pct: number;
  question_count: number;
}

interface HubPayload {
  user: UserProfile;
  active_session: ActiveSessionSummary | null;
  weekly_hours: number;
  weekly_growth_pct: number;
  weakest: {
    skill: "listening" | "reading" | "grammar" | "writing";
    label: string;
    accuracy: number;
  };
  skill_mastery: Record<string, number>;
  modules: ExamModuleItem[];
  connected_devices: string[];
  db_mode: string;
}

type StudyModeKey = "focus" | "sprint_5m" | "mock_test" | "custom";

export default function HomePage() {
  const router = useRouter();
  const { user, activeSession, wsConnected, loadingAuth } = useSync();

  const [hub, setHub] = useState<HubPayload | null>(null);
  const [selectedMode, setSelectedMode] = useState<StudyModeKey>("focus");
  const [customCount, setCustomCount] = useState<number>(8);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [skillFilter, setSkillFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [startingQuest, setStartingQuest] = useState(false);

  useEffect(() => {
    if (!loadingAuth && !window.localStorage.getItem("lingolab_token")) {
      router.replace("/login");
      return;
    }
    apiFetch<HubPayload>("/api/analytics/hub")
      .then((res) => setHub(res))
      .catch(() => {
        if (!window.localStorage.getItem("lingolab_token")) {
          router.replace("/login");
        }
      });
  }, [loadingAuth, router, user?.today_sec, user?.xp]);

  const liveUser = user ?? hub?.user;
  const liveActiveSession = activeSession ?? hub?.active_session;

  const filteredModules = useMemo(() => {
    const list = hub?.modules ?? [];
    return list.filter((m) => {
      const matchesSkill = skillFilter === "all" || m.skill === skillFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.skill.toLowerCase().includes(q) ||
        m.exam_type.toLowerCase().includes(q);
      return matchesSkill && matchesSearch;
    });
  }, [hub?.modules, skillFilter, searchQuery]);

  const launchQuest = async (opts: {
    module_id?: string;
    skill?: "listening" | "reading" | "grammar" | "writing";
    mode?: string;
  }) => {
    if (startingQuest) return;
    setStartingQuest(true);
    try {
      const modeToUse = opts.mode || selectedMode;
      const count =
        modeToUse === "sprint_5m"
          ? 5
          : modeToUse === "mock_test"
          ? 12
          : modeToUse === "custom"
          ? customCount
          : 8;

      const res = await apiFetch<{ session: { id: string } }>(
        "/api/sessions/start",
        {
          method: "POST",
          body: JSON.stringify({
            module_id: opts.module_id,
            skill: opts.skill,
            mode: modeToUse,
            device_type: detectDeviceType(),
            question_count: count,
          }),
        }
      );
      router.push(`/arena?session_id=${res.session.id}`);
    } catch {
      router.push("/arena");
    } finally {
      setStartingQuest(false);
    }
  };

  const studyModes: {
    id: StudyModeKey;
    label: string;
    icon: string;
  }[] = [
    { id: "focus", label: "Focus", icon: "center_focus_strong" },
    { id: "sprint_5m", label: "Sprint 5m", icon: "timer" },
    { id: "mock_test", label: "Mock Test", icon: "assignment" },
    { id: "custom", label: `+ Custom (${customCount})`, icon: "add" },
  ];

  return (
    <AppShell>
      {/* Mobile Compact Top Sync Header (< lg) */}
      <header className="flex lg:hidden items-center justify-between gap-sm">
        <div className="flex items-center gap-sm">
          <div className="w-9 h-9 rounded-full bg-matte-black text-acid-yellow flex items-center justify-center">
            <span className="material-symbols-outlined icon-filled text-title-md">
              bolt
            </span>
          </div>
          <div>
            <p className="font-metric text-title-md text-on-card-surface tabular-nums leading-none">
              {formatClock(liveUser?.today_sec ?? 1125)}
            </p>
            <span className="inline-flex items-center gap-xs text-label-md text-on-sync-green-tint font-label mt-xs">
              <span
                className={`w-2 h-2 rounded-full bg-sync-green ${
                  wsConnected ? "animate-pulse" : ""
                }`}
              />
              <span>Synced</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-sm">
          <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-acid-yellow text-on-acid-yellow font-label text-label-md tabular-nums">
            <span className="material-symbols-outlined icon-filled text-body-md">
              local_fire_department
            </span>
            <span>{liveUser?.daily_streak ?? 7}d</span>
          </span>
          <img
            src={
              liveUser?.avatar_url ||
              "https://api.dicebear.com/9.x/notionists/svg?seed=AlexChen&backgroundColor=e8f158"
            }
            alt={liveUser?.display_name || "Learner"}
            className="w-9 h-9 rounded-full object-cover border border-outline-subtle bg-acid-yellow"
          />
        </div>
      </header>

      {/* Desktop Top Bar (lg+) */}
      <header className="hidden lg:flex items-center justify-between gap-xl">
        {/* Live Sync Timer */}
        <div className="flex items-center gap-md">
          <div className="flex items-baseline gap-sm">
            <span className="font-metric text-headline-md text-on-card-surface tabular-nums">
              {formatClock(liveUser?.today_sec ?? 1125)}
            </span>
            <span className="text-body-sm text-text-secondary">Today</span>
          </div>
          <span
            role="status"
            className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-sync-green-tint text-on-sync-green-tint font-label"
          >
            <span
              className={`w-2 h-2 rounded-full bg-sync-green ${
                wsConnected ? "animate-pulse" : ""
              }`}
            />
            <span className="text-label-md">Synced Desktop &amp; Mobile</span>
          </span>
        </div>

        {/* Center Pill Search Bar */}
        <div className="flex-1 max-w-md">
          <label className="relative flex items-center">
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-title-md text-text-secondary absolute left-lg"
            >
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search TOEIC parts, grammar, exit quests..."
              className="w-full rounded-full bg-card-surface border border-outline-subtle pl-4xl pr-xl py-sm text-body-md text-on-card-surface placeholder:text-text-secondary focus:border-matte-black focus:outline-none"
            />
          </label>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-md">
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            aria-label="Sync Telemetry"
            title="View Cross-Device Sync Telemetry"
            className="w-10 h-10 rounded-full bg-card-surface border border-outline-subtle text-on-card-surface flex items-center justify-center relative hover:bg-neutral-subtle transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-title-md">
              notifications
            </span>
            {liveActiveSession && (
              <span className="w-2 h-2 rounded-full bg-error-red absolute top-2 right-2" />
            )}
          </button>

          <span className="inline-flex items-center gap-xs px-lg py-sm rounded-full bg-acid-yellow text-on-acid-yellow font-label">
            <span className="material-symbols-outlined icon-filled text-title-md">
              local_fire_department
            </span>
            <span className="text-label-md tabular-nums">
              {liveUser?.daily_streak ?? 7} Days
            </span>
          </span>

          <div className="flex items-center gap-sm pl-xs pr-md py-xs rounded-full bg-card-surface border border-outline-subtle">
            <img
              src={
                liveUser?.avatar_url ||
                "https://api.dicebear.com/9.x/notionists/svg?seed=AlexChen&backgroundColor=e8f158"
              }
              alt={liveUser?.display_name || "Alex"}
              className="w-8 h-8 rounded-full object-cover bg-acid-yellow"
            />
            <span className="font-label text-label-md text-on-card-surface">
              {liveUser?.short_name || "Alex"}
            </span>
            <span className="px-sm py-xs rounded-full bg-matte-black text-acid-yellow font-label text-label-md tabular-nums">
              Lv.{liveUser?.level ?? 14}
            </span>
          </div>
        </div>
      </header>

      {/* Live Cross-Device Resume Banner (Shows whenever a quest is in progress on Desktop or Mobile!) */}
      {liveActiveSession && (
        <section className="bg-matte-black text-on-matte-black rounded-2xl px-xl py-lg flex flex-wrap items-center justify-between gap-md border border-acid-yellow/40 shadow-[0_8px_24px_rgba(20,21,23,0.08)]">
          <div className="flex items-center gap-md">
            <span className="w-10 h-10 rounded-full bg-acid-yellow text-on-acid-yellow flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined icon-filled text-title-md">
                {liveActiveSession.device_type === "mobile"
                  ? "smartphone"
                  : "laptop_mac"}
              </span>
            </span>
            <div>
              <div className="flex items-center gap-sm flex-wrap">
                <span className="font-title text-title-md text-on-matte-black">
                  Continue: {liveActiveSession.title}
                </span>
                <span className="px-sm py-xs rounded-full bg-white/10 text-acid-yellow font-label text-label-sm uppercase">
                  Synced from {liveActiveSession.device_type}
                </span>
              </div>
              <p className="text-body-sm text-dark-muted tabular-nums">
                Question {liveActiveSession.current_index + 1} /{" "}
                {liveActiveSession.total_questions} • Timer{" "}
                {formatClock(liveActiveSession.duration_sec)} •{" "}
                {liveActiveSession.hp_left} HP left
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              router.push(`/arena?session_id=${liveActiveSession.id}`)
            }
            className="inline-flex items-center gap-xs px-xl py-sm rounded-full bg-acid-yellow text-on-acid-yellow font-label text-label-lg hover:bg-acid-yellow-soft transition-colors duration-state-change"
          >
            <span>Resume Quest</span>
            <span className="material-symbols-outlined text-title-md">
              arrow_forward
            </span>
          </button>
        </section>
      )}

      {/* Mobile Horizontally Scrollable Study Mode Circles (< lg) */}
      <section
        aria-label="Study Modes"
        className="flex lg:hidden items-center gap-lg overflow-x-auto no-scrollbar pb-xs"
      >
        {studyModes.map((m) => {
          const active = selectedMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setSelectedMode(m.id);
                if (m.id === "custom") setShowCustomModal((v) => !v);
              }}
              className="flex flex-col items-center gap-xs shrink-0"
            >
              <span
                className={
                  active
                    ? "w-14 h-14 rounded-full bg-matte-black text-acid-yellow flex items-center justify-center"
                    : "w-14 h-14 rounded-full bg-card-surface text-on-card-surface shadow-[0_4px_12px_rgba(20,21,23,0.04)] flex items-center justify-center"
                }
              >
                <span
                  className={`material-symbols-outlined text-title-lg ${
                    active ? "icon-filled" : ""
                  }`}
                >
                  {m.icon}
                </span>
              </span>
              <span
                className={`font-label text-label-md ${
                  active ? "text-on-card-surface" : "text-text-secondary"
                }`}
              >
                {m.id === "custom" ? "+ Custom" : m.label}
              </span>
            </button>
          );
        })}
      </section>

      {showCustomModal && (
        <div className="bg-card-surface border border-outline-subtle rounded-xl p-lg flex flex-wrap items-center justify-between gap-md">
          <span className="font-label text-label-lg">
            Custom Quest Length: {customCount} Questions
          </span>
          <div className="flex items-center gap-sm">
            {[5, 8, 12, 16].map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => setCustomCount(cnt)}
                className={
                  customCount === cnt
                    ? "px-md py-xs rounded-full bg-matte-black text-acid-yellow font-label text-label-md"
                    : "px-md py-xs rounded-full bg-canvas-bg text-on-card-surface font-label text-label-md"
                }
              >
                {cnt} Qs
              </button>
            ))}
            <button
              type="button"
              onClick={() => launchQuest({ mode: "custom" })}
              className="px-lg py-xs rounded-full bg-acid-yellow text-on-acid-yellow font-label text-label-md"
            >
              Start Custom
            </button>
          </div>
        </div>
      )}

      {/* Main Bento Grid */}
      <main className="grid grid-cols-1 lg:grid-cols-12 gap-lg lg:gap-xl items-stretch flex-1">
        {/* Left & Center Columns (7 cols on Desktop) */}
        <div className="lg:col-span-7 flex flex-col lg:grid lg:grid-cols-12 gap-lg lg:gap-xl">
          {/* Featured Arena Dark Visual Hero Card (Shows top on Mobile, center on Desktop via order) */}
          <article className="order-1 lg:order-3 lg:col-span-12 bg-matte-black text-on-matte-black rounded-2xl p-xl lg:p-2xl relative overflow-hidden flex flex-col justify-between min-h-[240px] lg:min-h-[340px]">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_82%_40%,rgba(232,241,88,0.28),transparent_52%),radial-gradient(circle_at_60%_90%,rgba(255,255,255,0.08),transparent_45%)]" />
            <div className="hidden sm:flex absolute right-8 top-1/2 -translate-y-1/2 w-48 h-48 rounded-full border border-acid-yellow/25 items-center justify-center pointer-events-none">
              <div className="w-32 h-32 rounded-full bg-acid-yellow/10 border border-acid-yellow/40 flex items-center justify-center">
                <span className="material-symbols-outlined icon-filled text-[54px] text-acid-yellow">
                  graphic_eq
                </span>
              </div>
            </div>
            <div className="absolute inset-0 bg-gradient-to-r from-matte-black via-matte-black/70 to-transparent" />

            {/* Top Floating Glassmorphic Pills */}
            <div className="relative z-10 flex items-center justify-between gap-md">
              <div className="flex items-center gap-xs lg:gap-sm">
                <span className="px-md py-xs rounded-full bg-white/15 backdrop-blur-md border border-white/15 font-label text-label-md text-on-matte-black">
                  Goal {liveUser?.target_toeic ?? 750}+
                </span>
                <span className="px-md py-xs rounded-full bg-white/15 backdrop-blur-md border border-white/15 font-label text-label-md text-acid-yellow">
                  2x XP
                </span>
              </div>
              <button
                type="button"
                disabled={startingQuest}
                onClick={() => launchQuest({ mode: "boss_quest" })}
                className="inline-flex items-center gap-xs px-lg py-xs rounded-full bg-acid-yellow text-on-acid-yellow font-label text-label-md hover:bg-acid-yellow-soft transition-colors duration-state-change"
              >
                <span className="w-2 h-2 rounded-full bg-matte-black" />
                <span>Start Boss Quest</span>
              </button>
            </div>

            {/* Center Title */}
            <div className="relative z-10 max-w-md my-auto py-md lg:py-lg">
              <span className="font-label text-label-md text-acid-yellow uppercase tracking-wider">
                Featured Arena
              </span>
              <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-matte-black mt-xs">
                Arena 01: TOEIC Listening &amp; Reading
              </h1>
              <p className="text-body-sm text-dark-muted mt-xs lg:mt-sm">
                Adaptive questions • Audio &amp; passage drills synced to
                mobile.
              </p>
            </div>

            {/* Bottom Quick-Mode Icons & Yellow Arrow CTA */}
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-sm">
                <button
                  type="button"
                  onClick={() => launchQuest({ skill: "listening" })}
                  className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md border border-white/15 hover:bg-white/25 flex items-center justify-center text-on-matte-black transition-colors duration-state-change"
                  title="Practice Listening"
                >
                  <span className="material-symbols-outlined text-title-md">
                    headphones
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => launchQuest({ skill: "reading" })}
                  className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md border border-white/15 hover:bg-white/25 flex items-center justify-center text-on-matte-black transition-colors duration-state-change"
                  title="Practice Reading"
                >
                  <span className="material-symbols-outlined text-title-md">
                    menu_book
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => launchQuest({ skill: "grammar" })}
                  className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md border border-white/15 hover:bg-white/25 flex items-center justify-center text-on-matte-black transition-colors duration-state-change"
                  title="Practice Grammar"
                >
                  <span className="material-symbols-outlined text-title-md">
                    spellcheck
                  </span>
                </button>
              </div>
              <button
                type="button"
                disabled={startingQuest}
                onClick={() => launchQuest({ mode: "boss_quest" })}
                aria-label="Enter Arena 01"
                className="w-11 h-11 lg:w-12 lg:h-12 rounded-full bg-acid-yellow text-on-acid-yellow flex items-center justify-center hover:bg-acid-yellow-soft transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined text-headline-md">
                  arrow_forward
                </span>
              </button>
            </div>
          </article>

          {/* Study Squad + Weekly Study Sync Row (2-col on mobile, 5+7 cols on desktop) */}
          <div className="order-2 lg:order-1 lg:col-span-12 grid grid-cols-2 lg:grid-cols-12 gap-md lg:gap-xl">
            {/* 1. Top-Left Yellow Gradient Card: Study Squad */}
            <article className="col-span-1 lg:col-span-5 bg-gradient-to-br from-acid-yellow-soft to-acid-yellow text-on-acid-yellow rounded-xl lg:rounded-2xl p-lg lg:p-2xl shadow-[0_8px_24px_rgba(20,21,23,0.04)] flex flex-col justify-between gap-md lg:gap-lg">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-title-md lg:text-title-lg">
                  Study Squad
                </h2>
                <span className="hidden lg:flex w-8 h-8 rounded-full bg-on-acid-yellow/10 items-center justify-center">
                  <span className="material-symbols-outlined text-title-md">
                    group
                  </span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-md">
                <div className="flex items-center -space-x-2 lg:-space-x-3">
                  <img
                    src="https://api.dicebear.com/9.x/notionists/svg?seed=Maya&backgroundColor=ffffff"
                    alt="Maya"
                    className="w-8 h-8 lg:w-10 lg:h-10 rounded-full object-cover border-2 border-acid-yellow bg-card-surface"
                  />
                  <img
                    src="https://api.dicebear.com/9.x/notionists/svg?seed=Kenji&backgroundColor=ffffff"
                    alt="Kenji"
                    className="w-8 h-8 lg:w-10 lg:h-10 rounded-full object-cover border-2 border-acid-yellow bg-card-surface"
                  />
                  <img
                    src="https://api.dicebear.com/9.x/notionists/svg?seed=Sara&backgroundColor=ffffff"
                    alt="Sara"
                    className="hidden sm:block w-8 h-8 lg:w-10 lg:h-10 rounded-full object-cover border-2 border-acid-yellow bg-card-surface"
                  />
                  <span className="w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-matte-black text-on-matte-black flex items-center justify-center border-2 border-acid-yellow font-label text-label-md tabular-nums">
                    4+
                  </span>
                </div>
                <span className="hidden sm:inline text-body-sm text-on-acid-yellow">
                  3 live now
                </span>
              </div>
            </article>

            {/* 2. Top-Middle White Card: Weekly Study Sync */}
            <article className="col-span-1 lg:col-span-7 bg-card-surface text-on-card-surface rounded-xl lg:rounded-2xl p-lg lg:p-2xl shadow-[0_8px_24px_rgba(20,21,23,0.04)] flex flex-col justify-between gap-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-label-md lg:text-title-lg text-text-secondary lg:text-on-card-surface">
                  Weekly Study Sync
                </h2>
                <span className="px-sm lg:px-md py-xs rounded-full bg-sync-green-tint text-on-sync-green-tint font-label text-label-md tabular-nums">
                  +{hub?.weekly_growth_pct ?? 17}%
                </span>
              </div>
              <div className="flex items-end justify-between gap-lg">
                <div>
                  <p className="font-metric text-metric-md lg:text-metric-lg tabular-nums">
                    {hub?.weekly_hours ?? 12.4} hrs
                  </p>
                  <p className="hidden lg:block text-body-sm text-text-secondary">
                    Mon–Sun combined
                  </p>
                </div>
                {/* Smooth Black Wave Chart with Yellow Peak Fill */}
                <svg
                  className="hidden lg:block w-40 h-16 overflow-visible"
                  viewBox="0 0 160 64"
                  fill="none"
                  aria-label="Weekly study wave chart"
                >
                  <defs>
                    <linearGradient id="peakFill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="#E8F158"
                        stopOpacity="0.65"
                      />
                      <stop offset="100%" stopColor="#E8F158" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M4 52 C28 48, 36 28, 56 32 C76 36, 86 10, 108 14 C128 18, 138 34, 156 22 L156 62 L4 62 Z"
                    fill="url(#peakFill)"
                  />
                  <path
                    d="M4 52 C28 48, 36 28, 56 32 C76 36, 86 10, 108 14 C128 18, 138 34, 156 22"
                    stroke="#141517"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="108"
                    cy="14"
                    r="5"
                    fill="#E8F158"
                    stroke="#141517"
                    strokeWidth="2.5"
                  />
                </svg>
              </div>
            </article>
          </div>

          {/* 4. Desktop Bottom-Left Card: Study Mode */}
          <article className="hidden lg:flex lg:order-4 lg:col-span-6 bg-card-surface text-on-card-surface rounded-2xl p-2xl shadow-[0_8px_24px_rgba(20,21,23,0.04)] flex-col justify-between gap-lg">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-lg">Study Mode</h2>
              <span className="text-label-md font-label text-text-secondary capitalize">
                {selectedMode.replace("_", " ")}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-sm">
              {studyModes.map((m) => {
                const active = selectedMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSelectedMode(m.id);
                      if (m.id === "custom") setShowCustomModal((v) => !v);
                    }}
                    className="flex flex-col items-center gap-xs group"
                  >
                    <span
                      className={
                        active
                          ? "w-12 h-12 rounded-full bg-matte-black text-acid-yellow flex items-center justify-center transition-colors duration-state-change"
                          : "w-12 h-12 rounded-full bg-canvas-bg text-on-card-surface group-hover:bg-neutral-subtle flex items-center justify-center transition-colors duration-state-change"
                      }
                    >
                      <span
                        className={`material-symbols-outlined text-title-lg ${
                          active ? "icon-filled" : ""
                        }`}
                      >
                        {m.icon}
                      </span>
                    </span>
                    <span
                      className={`font-label text-label-md ${
                        active ? "text-on-card-surface" : "text-text-secondary"
                      }`}
                    >
                      {m.id === "custom" ? "+ Custom" : m.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </article>

          {/* 5. Bottom-Middle Card: Quick Start (Daily Quest + Weakest Skill 1-Click Drill!) */}
          <article className="order-3 lg:order-5 lg:col-span-6 bg-card-surface text-on-card-surface rounded-2xl p-xl lg:p-2xl shadow-[0_8px_24px_rgba(20,21,23,0.04)] flex flex-col justify-between gap-md">
            <h2 className="font-title text-title-lg">Quick Start</h2>
            <div className="flex flex-col gap-sm">
              <div className="flex items-center justify-between gap-md p-sm pl-lg rounded-full bg-canvas-bg">
                <div>
                  <p className="font-label text-label-lg text-on-card-surface">
                    Daily Quest
                  </p>
                  <p className="text-label-md text-text-secondary">
                    10 mixed items • +150 XP
                  </p>
                </div>
                <button
                  type="button"
                  disabled={startingQuest}
                  onClick={() => launchQuest({ mode: "daily_quest" })}
                  aria-label="Start Daily Quest"
                  className="w-10 h-10 rounded-full bg-matte-black text-on-matte-black flex items-center justify-center shrink-0 hover:opacity-90 transition-opacity duration-state-change"
                >
                  <span className="material-symbols-outlined icon-filled text-title-md">
                    play_arrow
                  </span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-md p-sm pl-lg rounded-full bg-canvas-bg">
                <div>
                  <p className="font-label text-label-lg text-on-card-surface">
                    Weakest Skill
                  </p>
                  <p className="text-label-md text-text-secondary tabular-nums">
                    {hub?.weakest?.label ?? "Writing & Clauses"} •{" "}
                    {hub?.weakest?.accuracy ?? 58}%
                  </p>
                </div>
                <button
                  type="button"
                  disabled={startingQuest}
                  onClick={() => launchQuest({ mode: "weakness_drill" })}
                  aria-label="Practice Weakest Skill"
                  title="1-Click Weakness Repair Drill"
                  className="w-10 h-10 rounded-full bg-matte-black text-acid-yellow flex items-center justify-center shrink-0 hover:opacity-90 transition-opacity duration-state-change"
                >
                  <span className="material-symbols-outlined icon-filled text-title-md">
                    play_arrow
                  </span>
                </button>
              </div>
            </div>
          </article>
        </div>

        {/* 6. Right Column: Exam Modules (5 cols on Desktop) */}
        <section className="lg:col-span-5 bg-transparent lg:bg-card-surface text-on-card-surface rounded-2xl lg:p-2xl lg:shadow-[0_8px_24px_rgba(20,21,23,0.04)] flex flex-col gap-md lg:gap-xl">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-lg">Exam Modules</h2>
            <span className="font-label text-label-md text-text-secondary tabular-nums">
              {filteredModules.length} Quests
            </span>
          </div>

          {/* Filter Pills */}
          <div
            role="tablist"
            aria-label="Filter exam modules"
            className="flex flex-wrap items-center gap-sm"
          >
            {[
              { id: "all", label: "All Skills" },
              { id: "listening", label: "Listening" },
              { id: "reading", label: "Reading" },
              { id: "grammar", label: "Grammar" },
              { id: "writing", label: "Writing" },
            ].map((tab) => {
              const active = skillFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSkillFilter(tab.id)}
                  className={
                    active
                      ? "px-lg py-xs rounded-full bg-matte-black text-on-matte-black font-label text-label-md transition-colors duration-state-change"
                      : "px-lg py-xs rounded-full bg-card-surface border border-outline-subtle text-text-secondary hover:text-on-card-surface font-label text-label-md transition-colors duration-state-change"
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* 2-Column Grid of Module Cards */}
          <div className="grid grid-cols-2 gap-md lg:gap-lg flex-1">
            {filteredModules.map((mod) => {
              const isDark = mod.featured_active;
              return (
                <article
                  key={mod.id}
                  onClick={() => launchQuest({ module_id: mod.id })}
                  className={
                    isDark
                      ? "cursor-pointer bg-gradient-to-br from-olive-dark-start to-olive-dark-end text-on-matte-black rounded-xl p-lg lg:p-xl flex flex-col justify-between gap-lg hover:scale-[1.01] transition-transform duration-state-change"
                      : "cursor-pointer bg-card-surface lg:bg-canvas-bg text-on-card-surface rounded-xl p-lg lg:p-xl shadow-[0_8px_24px_rgba(20,21,23,0.04)] lg:shadow-none flex flex-col justify-between gap-lg hover:bg-neutral-subtle/60 transition-colors duration-state-change"
                  }
                >
                  <div className="flex items-start justify-between gap-sm">
                    <span
                      className={
                        isDark
                          ? "px-sm py-xs rounded-full bg-white/10 font-label text-label-md text-acid-yellow capitalize"
                          : "px-sm py-xs rounded-full bg-canvas-bg lg:bg-card-surface font-label text-label-md text-text-secondary capitalize"
                      }
                    >
                      {mod.skill}
                    </span>
                    <button
                      type="button"
                      aria-label={`Play ${mod.title}`}
                      className={
                        isDark
                          ? "w-9 h-9 lg:w-10 lg:h-10 rounded-full bg-acid-yellow text-on-acid-yellow flex items-center justify-center shadow-[0_0_16px_rgba(232,241,88,0.4)] shrink-0"
                          : "w-9 h-9 lg:w-10 lg:h-10 rounded-full bg-neutral-subtle text-on-card-surface flex items-center justify-center shrink-0 hover:bg-outline-subtle"
                      }
                    >
                      <span className="material-symbols-outlined icon-filled text-title-md">
                        play_arrow
                      </span>
                    </button>
                  </div>
                  <div>
                    <h3 className="font-title text-title-md">{mod.title}</h3>
                    <p
                      className={`text-label-md lg:text-body-sm mt-xs tabular-nums ${
                        isDark ? "text-dark-muted" : "text-text-secondary"
                      }`}
                    >
                      {mod.mastery_pct}% • {mod.est_minutes}m
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </AppShell>
  );
}
