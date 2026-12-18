"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { useSync } from "@/context/SyncContext";
import { useMascot } from "@/context/MascotContext";
import { MascotAvatar } from "@/components/MascotCompanion";
import { ActiveSessionSummary, apiFetch, UserProfile } from "@/lib/api";
import { detectDeviceType, formatClock } from "@/lib/format";
import { getFrameMeta, resolveUserAvatar } from "@/lib/profile";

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

const SKILL_HOVER_PROMPTS: Record<string, string> = {
  listening:
    "ซ้อมพาร์ทฟัง! จับ Keyword คำถามตัวแรกให้ทัน ปรับสปีดเสียงใน Arena ได้ด้วยนะ!",
  reading:
    "พาร์ทอ่าน Part 7! สแกนหาคำสำคัญที่ไฮไลต์ไว้ จะประหยัดเวลาทำข้อสอบได้เพียบ!",
  grammar:
    "เก็บแต้ม Grammar ไวสุด! ดูโครงสร้างหน้า-หลังช่องว่าง ลุยด่านนี้กันเลย!",
  writing:
    "อัปสกิล Writing & Clauses สำหรับ Exit Exam! พี่หมีเตรียมคำอธิบายละเอียดไว้ให้แล้ว!",
};

export default function HomePage() {
  const router = useRouter();
  const { user, activeSession, wsConnected, loadingAuth } = useSync();
  const {
    reactMascot,
    triggerCheer,
    triggerExamTip,
    setShowSheetModal,
  } = useMascot();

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
    reactMascot("happy", "ลุยด่านกันเลย! คู่หูตามไปเชียร์ในสนาม Arena แล้ว!", {
      subLabel: "Quest Launching",
      burst: true,
    });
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
    speech: string;
  }[] = [
    {
      id: "focus",
      label: "Focus",
      icon: "center_focus_strong",
      speech: "โหมด Focus (8 ข้อ): ค่อยๆ วิเคราะห์โจทย์พร้อมคำอธิบายแบบละเอียด!",
    },
    {
      id: "sprint_5m",
      label: "Sprint 5m",
      icon: "timer",
      speech: "โหมด Sprint 5 นาที (5 ข้อ): เหมาะมากเวลาว่างสั้นๆ บนมือถือ!",
    },
    {
      id: "mock_test",
      label: "Mock Test",
      icon: "assignment",
      speech: "โหมด Mock Test (12 ข้อ): จำลองสนามสอบจริง วัดความอึดและความแม่น!",
    },
    {
      id: "custom",
      label: `+ Custom (${customCount})`,
      icon: "add",
      speech: "โหมด Custom: เลือกจำนวนข้อที่อยากซ้อมเองตามใจชอบเลย!",
    },
  ];

  return (
    <AppShell skillContext={skillFilter}>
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
          <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-berry text-on-berry font-label text-label-md tabular-nums">
            <span className="material-symbols-outlined icon-filled text-body-md">
              local_fire_department
            </span>
            <span>{liveUser?.daily_streak ?? 7}d</span>
          </span>
          <Link
            href="/profile"
            aria-label="ตกแต่งโปรไฟล์"
            className="rounded-full pill-interactive"
          >
            <img
              src={resolveUserAvatar(liveUser?.avatar_url)}
              alt={liveUser?.display_name || "Learner"}
              className={`w-9 h-9 rounded-full object-cover bg-canvas-bg ${
                getFrameMeta(liveUser?.avatar_frame).compactRingClass
              }`}
            />
          </Link>
        </div>
      </header>

      {/* Desktop Top Bar (lg+) */}
      <header className="hidden lg:flex items-center justify-between gap-xl">
        {/* Live Sync Timer */}
        <div
          onMouseEnter={() =>
            reactMascot(
              "happy",
              "เวลาเรียนวันนี้ซิงก์อัตโนมัติทั้งบน Desktop และ Mobile เลยนะ!"
            )
          }
          className="flex items-center gap-md cursor-default"
        >
          <div className="flex items-baseline gap-sm">
            <span className="font-metric text-headline-md text-on-card-surface tabular-nums">
              {formatClock(liveUser?.today_sec ?? 1125)}
            </span>
            <span className="text-body-sm text-text-secondary">Today</span>
          </div>
          <span
            role="status"
            className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-sync-green-tint border border-sync-green/30 text-on-sync-green-tint font-label pill-interactive"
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
          <label className="relative flex items-center group">
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-title-md text-text-secondary group-focus-within:text-acid-yellow absolute left-lg transition-colors"
            >
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search TOEIC parts, grammar, exit quests..."
              className="w-full rounded-full bg-card-surface border border-outline-subtle hover:border-slate-mid pl-4xl pr-xl py-sm text-body-md text-on-card-surface placeholder:text-text-secondary focus:border-acid-yellow focus:outline-none transition-colors"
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
            className="w-10 h-10 rounded-full bg-card-surface border border-outline-subtle text-on-card-surface flex items-center justify-center relative hover:bg-neutral-subtle hover:border-acid-yellow/40 pill-interactive"
          >
            <span className="material-symbols-outlined text-title-md">
              notifications
            </span>
            {liveActiveSession && (
              <span className="w-2 h-2 rounded-full bg-berry-soft animate-ping absolute top-2 right-2" />
            )}
          </button>

          <button
            type="button"
            onClick={triggerCheer}
            title="คลิกเพื่อให้คู่หูเชียร์ Daily Streak!"
            className="inline-flex items-center gap-xs px-lg py-sm rounded-full bg-berry text-on-berry font-label shadow-[0_6px_16px_rgba(150,41,28,0.38)] pill-interactive hover:bg-berry-soft"
          >
            <span className="material-symbols-outlined icon-filled text-title-md text-acid-yellow">
              local_fire_department
            </span>
            <span className="text-label-md tabular-nums">
              {liveUser?.daily_streak ?? 7} Days
            </span>
          </button>

          <Link
            href="/profile"
            title="ตกแต่งการ์ดโปรไฟล์ของคุณ"
            onMouseEnter={() =>
              reactMascot(
                "happy",
                "คลิกเพื่อไปหน้า Profile Studio แต่งกรอบอวาตาร์และฉายาเท่ๆ กัน!"
              )
            }
            className="flex items-center gap-sm pl-xs pr-md py-xs rounded-full bg-card-surface border border-outline-subtle hover:border-acid-yellow/50 transition-colors pill-interactive"
          >
            <img
              src={resolveUserAvatar(liveUser?.avatar_url)}
              alt={liveUser?.display_name || "Alex"}
              className={`w-8 h-8 rounded-full object-cover bg-canvas-bg ${
                getFrameMeta(liveUser?.avatar_frame).compactRingClass
              }`}
            />
            <span className="font-label text-label-md text-on-card-surface">
              {liveUser?.short_name || "Alex"}
            </span>
            <span className="px-sm py-xs rounded-full bg-matte-black text-acid-yellow font-label text-label-md tabular-nums">
              Lv.{liveUser?.level ?? 14}
            </span>
          </Link>
        </div>
      </header>

      {/* Live Cross-Device Resume Banner */}
      {liveActiveSession && (
        <section
          onMouseEnter={() =>
            reactMascot(
              "encourage",
              `มีด่าน "${liveActiveSession.title}" ทำค้างไว้ที่ข้อ ${
                liveActiveSession.current_index + 1
              } กด Resume ลุยต่อได้ทันทีเลย!`
            )
          }
          className="bg-gradient-to-r from-matte-black via-olive-dark-end to-berry/40 text-on-matte-black rounded-2xl px-xl py-lg flex flex-wrap items-center justify-between gap-md border border-acid-yellow/45 shadow-[0_12px_28px_rgba(0,0,0,0.3)] bento-card-hover"
        >
          <div className="flex items-center gap-md">
            <span className="w-11 h-11 rounded-full bg-acid-yellow text-on-acid-yellow flex items-center justify-center shrink-0">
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
            className="inline-flex items-center gap-xs px-xl py-sm rounded-full bg-berry text-on-berry border border-acid-yellow/40 font-label text-label-lg hover:bg-berry-soft pill-interactive shadow-[0_6px_18px_rgba(150,41,28,0.4)]"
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
                reactMascot("happy", m.speech);
                if (m.id === "custom") setShowCustomModal((v) => !v);
              }}
              className="flex flex-col items-center gap-xs shrink-0 pill-interactive"
            >
              <span
                className={
                  active
                    ? "w-14 h-14 rounded-full bg-matte-black text-acid-yellow border border-acid-yellow/50 flex items-center justify-center"
                    : "w-14 h-14 rounded-full bg-card-surface border border-outline-subtle text-on-card-surface flex items-center justify-center"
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
                  active ? "text-acid-yellow" : "text-text-secondary"
                }`}
              >
                {m.id === "custom" ? "+ Custom" : m.label}
              </span>
            </button>
          );
        })}
      </section>

      {showCustomModal && (
        <div className="bg-card-surface border border-acid-yellow/40 rounded-xl p-lg flex flex-wrap items-center justify-between gap-md animate-bubble-pop">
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
                    ? "px-md py-xs rounded-full bg-matte-black text-acid-yellow font-label text-label-md pill-interactive"
                    : "px-md py-xs rounded-full bg-canvas-bg text-on-card-surface font-label text-label-md pill-interactive"
                }
              >
                {cnt} Qs
              </button>
            ))}
            <button
              type="button"
              onClick={() => launchQuest({ mode: "custom" })}
              className="px-lg py-xs rounded-full bg-berry text-on-berry font-label text-label-md pill-interactive"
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
          {/* 1 & 2. Study Squad + Weekly Study Sync Row */}
          <div className="order-2 lg:order-1 lg:col-span-12 grid grid-cols-2 lg:grid-cols-12 gap-md lg:gap-xl">
            {/* 1. Top-Left Warm Cream-Gold Gradient Card: Study Squad */}
            <article
              onMouseEnter={() =>
                reactMascot(
                  "happy",
                  "เพื่อนๆ ใน Study Squad กำลังซ้อมสดอยู่ 3 คน! เข้าไปทำคะแนนแซงกันเลย!"
                )
              }
              className="col-span-1 lg:col-span-5 bg-gradient-to-br from-acid-yellow-soft to-acid-yellow text-on-acid-yellow rounded-xl lg:rounded-2xl p-lg lg:p-2xl shadow-[0_10px_28px_rgba(0,0,0,0.22)] flex flex-col justify-between gap-md lg:gap-lg bento-card-hover sheen-hover"
            >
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
                    src="/images/avatar_2.png"
                    alt="Maya"
                    className="w-8 h-8 lg:w-10 lg:h-10 rounded-full object-cover border-2 border-acid-yellow hover:scale-110 hover:z-10 transition-transform"
                  />
                  <img
                    src="/images/avatar_3.png"
                    alt="Kenji"
                    className="w-8 h-8 lg:w-10 lg:h-10 rounded-full object-cover border-2 border-acid-yellow hover:scale-110 hover:z-10 transition-transform"
                  />
                  <img
                    src="/images/avatar_4.png"
                    alt="Sara"
                    className="hidden sm:block w-8 h-8 lg:w-10 lg:h-10 rounded-full object-cover border-2 border-acid-yellow hover:scale-110 hover:z-10 transition-transform"
                  />
                  <span className="w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-matte-black text-on-matte-black flex items-center justify-center border-2 border-acid-yellow font-label text-label-md tabular-nums">
                    4+
                  </span>
                </div>
                <span className="hidden sm:inline text-body-sm font-label text-on-acid-yellow">
                  3 live now
                </span>
              </div>
            </article>

            {/* 2. Top-Middle Dark Slate Card: Weekly Study Sync */}
            <article
              onMouseEnter={() =>
                reactMascot(
                  "encourage",
                  `สัปดาห์นี้สะสมเวลาเรียนได้ ${
                    hub?.weekly_hours ?? 12.4
                  } ชั่วโมง โตขึ้น +${
                    hub?.weekly_growth_pct ?? 17
                  }% สม่ำเสมอสุดๆ!`
                )
              }
              onClick={() => router.push("/dashboard")}
              className="cursor-pointer col-span-1 lg:col-span-7 bg-card-surface border border-outline-subtle/70 text-on-card-surface rounded-xl lg:rounded-2xl p-lg lg:p-2xl shadow-[0_10px_28px_rgba(0,0,0,0.22)] flex flex-col justify-between gap-sm bento-card-hover"
            >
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
                {/* Smooth Cream Wave Chart with Wish Steel Fill & Berry Node */}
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
                        stopColor="#5B8498"
                        stopOpacity="0.55"
                      />
                      <stop offset="100%" stopColor="#5B8498" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M4 52 C28 48, 36 28, 56 32 C76 36, 86 10, 108 14 C128 18, 138 34, 156 22 L156 62 L4 62 Z"
                    fill="url(#peakFill)"
                  />
                  <path
                    d="M4 52 C28 48, 36 28, 56 32 C76 36, 86 10, 108 14 C128 18, 138 34, 156 22"
                    stroke="#FCE8B8"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="108"
                    cy="14"
                    r="5"
                    fill="#96291C"
                    stroke="#F3F4F6"
                    strokeWidth="2.5"
                  />
                </svg>
              </div>
            </article>
          </div>

          {/* 3. Featured Arena Snowy Mountain Hero Card + Interactive Mascot Companion */}
          <article
            onMouseEnter={() =>
              reactMascot(
                "happy",
                "ด่านแนะนำวันนี้! Arena 01 ได้ XP คูณ 2 ทั้งพาร์ทฟังและอ่าน พร้อมลุยไหม?"
              )
            }
            className="order-1 lg:order-3 lg:col-span-12 bg-matte-black text-on-matte-black rounded-2xl p-xl lg:p-2xl relative overflow-hidden flex flex-col justify-between min-h-[260px] lg:min-h-[345px] border border-slate-mid/40 shadow-[0_16px_38px_rgba(24,79,97,0.3)] bento-card-hover sheen-hover group"
          >
            <img
              src="/images/winter-hero.png"
              alt="Snowy mountain sunrise arena backdrop"
              className="absolute inset-0 w-full h-full object-cover object-center opacity-75 transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-matte-black/95 via-matte-black/80 to-matte-black/45" />

            {/* Top Floating Glassmorphic Pills */}
            <div className="relative z-10 flex items-center justify-between gap-md">
              <div className="flex items-center gap-xs lg:gap-sm">
                <span className="px-md py-xs rounded-full bg-matte-black/70 backdrop-blur-md border border-white/15 font-label text-label-md text-on-matte-black">
                  Goal {liveUser?.target_toeic ?? 750}+
                </span>
                <span className="px-md py-xs rounded-full bg-matte-black/70 backdrop-blur-md border border-white/15 font-label text-label-md text-acid-yellow">
                  2x XP
                </span>
              </div>
              <button
                type="button"
                disabled={startingQuest}
                onClick={() => launchQuest({ mode: "boss_quest" })}
                className="inline-flex items-center gap-xs px-lg py-xs rounded-full bg-berry text-on-berry border border-acid-yellow/35 font-label text-label-md hover:bg-berry-soft pill-interactive shadow-[0_6px_18px_rgba(150,41,28,0.45)]"
              >
                <span className="w-2 h-2 rounded-full bg-on-berry animate-pulse" />
                <span>Start Boss Quest</span>
              </button>
            </div>

            {/* Center Title + Mascot Hero Companion */}
            <div className="relative z-10 flex items-center justify-between gap-lg my-auto py-md lg:py-lg">
              <div className="max-w-md">
                <span className="font-label text-label-md text-acid-yellow uppercase tracking-wider">
                  Featured Arena
                </span>
                <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-matte-black mt-xs text-balance">
                  Arena 01: TOEIC Listening &amp; Reading
                </h1>
                <p className="text-body-sm text-dark-muted mt-xs lg:mt-sm">
                  Adaptive questions • Audio &amp; passage drills synced to
                  mobile with live Mascot coaching.
                </p>
              </div>

              {/* Hero Inline Mascot Stage */}
              <div className="hidden sm:flex flex-col items-center gap-xs shrink-0 pr-sm">
                <MascotAvatar size="lg" />
                <button
                  type="button"
                  onClick={() => setShowSheetModal(true)}
                  className="px-md py-0.5 rounded-full bg-canvas-bg/75 backdrop-blur-md border border-acid-yellow/35 text-acid-yellow font-label text-label-sm pill-interactive"
                >
                  แตะเพื่อขอกำลังใจ / เปลี่ยนตัว
                </button>
              </div>
            </div>

            {/* Bottom Quick-Mode Icons & Berry Arrow CTA */}
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-sm">
                <button
                  type="button"
                  onClick={() => launchQuest({ skill: "listening" })}
                  onMouseEnter={() =>
                    reactMascot("thinking", SKILL_HOVER_PROMPTS.listening)
                  }
                  className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md border border-white/15 hover:bg-berry hover:border-acid-yellow/50 flex items-center justify-center text-on-matte-black pill-interactive"
                  title="Practice Listening"
                >
                  <span className="material-symbols-outlined text-title-md">
                    headphones
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => launchQuest({ skill: "reading" })}
                  onMouseEnter={() =>
                    reactMascot("thinking", SKILL_HOVER_PROMPTS.reading)
                  }
                  className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md border border-white/15 hover:bg-berry hover:border-acid-yellow/50 flex items-center justify-center text-on-matte-black pill-interactive"
                  title="Practice Reading"
                >
                  <span className="material-symbols-outlined text-title-md">
                    menu_book
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => launchQuest({ skill: "grammar" })}
                  onMouseEnter={() =>
                    reactMascot("thinking", SKILL_HOVER_PROMPTS.grammar)
                  }
                  className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md border border-white/15 hover:bg-berry hover:border-acid-yellow/50 flex items-center justify-center text-on-matte-black pill-interactive"
                  title="Practice Grammar"
                >
                  <span className="material-symbols-outlined text-title-md">
                    spellcheck
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerExamTip(skillFilter)}
                  className="hidden md:inline-flex items-center gap-1 px-md py-xs rounded-full bg-white/10 backdrop-blur-md border border-white/15 hover:border-acid-yellow/50 text-acid-yellow font-label text-label-sm pill-interactive"
                >
                  <span className="material-symbols-outlined icon-filled text-body-md">
                    lightbulb
                  </span>
                  <span>ขอทริคก่อนเข้าด่าน</span>
                </button>
              </div>

              <button
                type="button"
                disabled={startingQuest}
                onClick={() => launchQuest({ mode: "boss_quest" })}
                aria-label="Enter Arena 01"
                className="w-11 h-11 lg:w-12 lg:h-12 rounded-full bg-berry text-on-berry border border-acid-yellow/40 flex items-center justify-center hover:bg-berry-soft shadow-[0_6px_18px_rgba(150,41,28,0.45)] pill-interactive"
              >
                <span className="material-symbols-outlined text-headline-md">
                  arrow_forward
                </span>
              </button>
            </div>
          </article>

          {/* 4. Desktop Bottom-Left Card: Study Mode */}
          <article className="hidden lg:flex lg:order-4 lg:col-span-6 bg-card-surface border border-outline-subtle/70 text-on-card-surface rounded-2xl p-2xl shadow-[0_10px_28px_rgba(0,0,0,0.22)] flex-col justify-between gap-lg bento-card-hover">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-lg">Study Mode</h2>
              <span className="text-label-md font-label text-acid-yellow capitalize">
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
                    onMouseEnter={() => reactMascot("idle", m.speech)}
                    onClick={() => {
                      setSelectedMode(m.id);
                      reactMascot("happy", m.speech);
                      if (m.id === "custom") setShowCustomModal((v) => !v);
                    }}
                    className="flex flex-col items-center gap-xs group pill-interactive"
                  >
                    <span
                      className={
                        active
                          ? "w-12 h-12 rounded-full bg-matte-black text-acid-yellow border border-acid-yellow/50 shadow-[0_6px_16px_rgba(24,79,97,0.5)] flex items-center justify-center transition-all duration-state-change"
                          : "w-12 h-12 rounded-full bg-canvas-bg border border-outline-subtle text-on-card-surface group-hover:bg-neutral-subtle group-hover:border-slate-mid flex items-center justify-center transition-all duration-state-change"
                      }
                    >
                      <span
                        className={`material-symbols-outlined text-title-lg transition-transform duration-200 group-hover:scale-110 ${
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
          <article className="order-3 lg:order-5 lg:col-span-6 bg-card-surface border border-outline-subtle/70 text-on-card-surface rounded-2xl p-xl lg:p-2xl shadow-[0_10px_28px_rgba(0,0,0,0.22)] flex flex-col justify-between gap-md bento-card-hover">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-lg">Quick Start</h2>
              <span className="text-label-sm font-label text-text-secondary">
                1-Click Drill
              </span>
            </div>
            <div className="flex flex-col gap-sm">
              <div
                onMouseEnter={() =>
                  reactMascot(
                    "happy",
                    "Daily Quest รวม 10 ข้อครบทุกทักษะ เก็บ +150 XP รักษาไฟ Streak!"
                  )
                }
                onClick={() => launchQuest({ mode: "daily_quest" })}
                className="cursor-pointer group flex items-center justify-between gap-md p-sm pl-lg rounded-full bg-canvas-bg border border-outline-subtle/60 hover:border-slate-mid transition-all"
              >
                <div>
                  <p className="font-label text-label-lg text-on-card-surface group-hover:text-acid-yellow transition-colors">
                    Daily Quest
                  </p>
                  <p className="text-label-md text-text-secondary">
                    10 mixed items • +150 XP
                  </p>
                </div>
                <button
                  type="button"
                  disabled={startingQuest}
                  aria-label="Start Daily Quest"
                  className="w-10 h-10 rounded-full bg-matte-black text-on-matte-black group-hover:bg-berry flex items-center justify-center shrink-0 pill-interactive"
                >
                  <span className="material-symbols-outlined icon-filled text-title-md">
                    play_arrow
                  </span>
                </button>
              </div>

              <div
                onMouseEnter={() =>
                  reactMascot(
                    "encourage",
                    `จุดที่ควรเสริมตอนนี้คือ ${
                      hub?.weakest?.label ?? "Writing & Clauses"
                    } (${
                      hub?.weakest?.accuracy ?? 58
                    }%) มาซ้อมเจาะจุดอ่อนกับพี่หมีกัน!`
                  )
                }
                onClick={() => launchQuest({ mode: "weakness_drill" })}
                className="cursor-pointer group flex items-center justify-between gap-md p-sm pl-lg rounded-full bg-canvas-bg border border-outline-subtle/60 hover:border-berry-soft transition-all"
              >
                <div>
                  <p className="font-label text-label-lg text-on-card-surface group-hover:text-acid-yellow transition-colors">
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
                  aria-label="Practice Weakest Skill"
                  title="1-Click Weakness Repair Drill"
                  className="w-10 h-10 rounded-full bg-berry text-on-berry flex items-center justify-center shrink-0 pill-interactive shadow-[0_4px_12px_rgba(150,41,28,0.4)]"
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
        <section className="lg:col-span-5 bg-transparent lg:bg-card-surface lg:border lg:border-outline-subtle/70 text-on-card-surface rounded-2xl lg:p-2xl lg:shadow-[0_10px_28px_rgba(0,0,0,0.22)] flex flex-col gap-md lg:gap-xl">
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
                  onClick={() => {
                    setSkillFilter(tab.id);
                    if (tab.id !== "all" && SKILL_HOVER_PROMPTS[tab.id]) {
                      reactMascot("thinking", SKILL_HOVER_PROMPTS[tab.id]);
                    }
                  }}
                  className={
                    active
                      ? "px-lg py-xs rounded-full bg-matte-black text-on-matte-black border border-acid-yellow/40 font-label text-label-md pill-interactive"
                      : "px-lg py-xs rounded-full bg-card-surface border border-outline-subtle text-text-secondary hover:text-on-card-surface hover:border-slate-mid font-label text-label-md pill-interactive"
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
                  onMouseEnter={() =>
                    reactMascot(
                      isDark ? "happy" : "thinking",
                      `${mod.title} (${mod.mastery_pct}% Mastery) — ${
                        SKILL_HOVER_PROMPTS[mod.skill] ||
                        "คลิกเพื่อเข้าซ้อมด่านนี้ได้เลย!"
                      }`
                    )
                  }
                  className={
                    isDark
                      ? "cursor-pointer group bg-gradient-to-br from-olive-dark-start to-olive-dark-end border border-slate-mid/45 hover:border-acid-yellow/65 text-on-matte-black rounded-xl p-lg lg:p-xl flex flex-col justify-between gap-lg bento-card-hover sheen-hover"
                      : "cursor-pointer group bg-card-surface lg:bg-canvas-bg border border-outline-subtle/70 hover:border-slate-mid text-on-card-surface rounded-xl p-lg lg:p-xl flex flex-col justify-between gap-lg bento-card-hover"
                  }
                >
                  <div className="flex items-start justify-between gap-sm">
                    <span
                      className={
                        isDark
                          ? "px-sm py-xs rounded-full bg-white/10 font-label text-label-md text-acid-yellow capitalize"
                          : "px-sm py-xs rounded-full bg-canvas-bg lg:bg-card-surface font-label text-label-md text-text-secondary group-hover:text-acid-yellow transition-colors capitalize"
                      }
                    >
                      {mod.skill}
                    </span>
                    <button
                      type="button"
                      aria-label={`Play ${mod.title}`}
                      className={
                        isDark
                          ? "w-9 h-9 lg:w-10 lg:h-10 rounded-full bg-berry text-on-berry flex items-center justify-center shadow-[0_0_16px_rgba(252,232,184,0.32)] shrink-0 group-hover:scale-110 transition-transform"
                          : "w-9 h-9 lg:w-10 lg:h-10 rounded-full bg-neutral-subtle text-on-card-surface group-hover:bg-berry group-hover:text-on-berry flex items-center justify-center shrink-0 group-hover:scale-110 transition-all"
                      }
                    >
                      <span className="material-symbols-outlined icon-filled text-title-md">
                        play_arrow
                      </span>
                    </button>
                  </div>
                  <div>
                    <h3 className="font-title text-title-md group-hover:text-acid-yellow transition-colors">
                      {mod.title}
                    </h3>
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
