"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { useSync } from "@/context/SyncContext";
import { useMascot } from "@/context/MascotContext";
import { MascotAvatar } from "@/components/MascotCompanion";
import { apiFetch, UserProfile } from "@/lib/api";
import {
  detectDeviceType,
  formatHoursMinutes,
  formatSessionDelta,
} from "@/lib/format";
import { getFrameMeta, resolveUserAvatar } from "@/lib/profile";

interface DailyActivityItem {
  day: string;
  short: string;
  desktop_min: number;
  mobile_min: number;
  is_today: boolean;
}

interface RecentSessionItem {
  id: string;
  title: string;
  device_type: "desktop" | "mobile";
  duration_sec: number;
  xp_earned: number;
  status: string;
}

interface DashboardPayload {
  user: UserProfile;
  estimated_toeic: number;
  toeic_delta: number;
  toeic_pct: number;
  exit_readiness: number;
  exit_threshold: number;
  ready_to_pass: boolean;
  skill_mastery: {
    listening: number;
    reading: number;
    grammar: number;
    writing: number;
  };
  weakest: {
    skill: "listening" | "reading" | "grammar" | "writing";
    label: string;
    accuracy: number;
  };
  daily_activity: DailyActivityItem[];
  recent_sessions: RecentSessionItem[];
}

export default function DashboardPage() {
  const router = useRouter();
  const { user, wsConnected, loadingAuth } = useSync();
  const { reactMascot, triggerCheer } = useMascot();

  const [data, setData] = useState<DashboardPayload | null>(null);
  const [startingDrill, setStartingDrill] = useState(false);
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  useEffect(() => {
    if (!loadingAuth && !window.localStorage.getItem("lingolab_token")) {
      router.replace("/login");
      return;
    }
    apiFetch<DashboardPayload>("/api/analytics/dashboard")
      .then((res) => setData(res))
      .catch(() => {
        if (!window.localStorage.getItem("lingolab_token")) {
          router.replace("/login");
        }
      });
  }, [loadingAuth, router, user?.total_sec, user?.xp]);

  const liveUser = user ?? data?.user;
  const desktopSec = liveUser?.desktop_sec ?? 14 * 3600;
  const mobileSec = liveUser?.mobile_sec ?? 10 * 3600 + 15 * 60;
  const totalSec = desktopSec + mobileSec;

  const startTargetedQuest = async (
    mode: "weakness_drill" | "mock_test"
  ) => {
    if (startingDrill) return;
    setStartingDrill(true);
    reactMascot(
      "happy",
      mode === "mock_test"
        ? "เปิดสนามสอบจำลอง Exit Exam Mock Test (12 ข้อ) ลุยเลย!"
        : "ไปซ้อมเจาะจุดอ่อนอัปคะแนนให้พุ่งกันเลย!",
      { burst: true }
    );
    try {
      const res = await apiFetch<{ session: { id: string } }>(
        "/api/sessions/start",
        {
          method: "POST",
          body: JSON.stringify({
            mode,
            device_type: detectDeviceType(),
            question_count: mode === "mock_test" ? 12 : 6,
          }),
        }
      );
      router.push(`/arena?session_id=${res.session.id}`);
    } catch {
      router.push("/arena");
    } finally {
      setStartingDrill(false);
    }
  };

  const mastery = data?.skill_mastery ?? {
    listening: 82,
    reading: 76,
    grammar: 68,
    writing: 58,
  };

  const skillEntries: {
    key: keyof typeof mastery;
    label: string;
    pct: number;
  }[] = [
    { key: "listening", label: "Listening", pct: mastery.listening },
    { key: "reading", label: "Reading", pct: mastery.reading },
    { key: "grammar", label: "Grammar", pct: mastery.grammar },
    { key: "writing", label: "Writing", pct: mastery.writing },
  ];
  const minSkillPct = Math.min(...skillEntries.map((s) => s.pct));

  return (
    <AppShell skillContext={data?.weakest?.skill ?? "writing"}>
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-xl">
        <div>
          <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-card-surface">
            Analytics &amp; Synced Time
          </h1>
          <div className="flex lg:hidden items-center gap-xs text-label-md text-on-sync-green-tint font-label mt-xs">
            <span
              className={`w-2 h-2 rounded-full bg-sync-green ${
                wsConnected ? "animate-pulse" : ""
              }`}
            />
            <span>Live Sync Active</span>
          </div>
          <p className="hidden lg:block text-body-sm text-text-secondary">
            Real-time study telemetry across your laptop and phone
          </p>
        </div>

        <div className="flex items-center gap-md">
          <span
            role="status"
            className="hidden lg:inline-flex items-center gap-xs px-md py-xs rounded-full bg-sync-green-tint border border-sync-green/30 text-on-sync-green-tint font-label"
          >
            <span
              className={`w-2 h-2 rounded-full bg-sync-green ${
                wsConnected ? "animate-pulse" : ""
              }`}
            />
            <span className="text-label-md">Live Sync Active</span>
          </span>

          <button
            type="button"
            onClick={triggerCheer}
            className="hidden sm:inline-flex items-center gap-xs px-lg py-sm rounded-full bg-acid-yellow text-on-acid-yellow font-label pill-interactive"
          >
            <span className="material-symbols-outlined icon-filled text-title-md text-berry">
              local_fire_department
            </span>
            <span className="text-label-md tabular-nums">
              {liveUser?.daily_streak ?? 7} Days
            </span>
          </button>

          <Link
            href="/profile"
            title="ตกแต่งโปรไฟล์และตั้งค่าคะแนนเป้าหมาย"
            className="flex items-center gap-sm pl-xs pr-xs lg:pr-md py-xs rounded-full bg-card-surface border border-outline-subtle hover:border-acid-yellow/50 pill-interactive"
          >
            <img
              src={resolveUserAvatar(liveUser?.avatar_url)}
              alt={liveUser?.display_name || "Alex"}
              className={`w-8 h-8 rounded-full object-cover bg-canvas-bg ${
                getFrameMeta(liveUser?.avatar_frame).compactRingClass
              }`}
            />
            <span className="hidden lg:inline font-label text-label-md text-on-card-surface">
              {liveUser?.short_name || "Alex"}
            </span>
            <span className="hidden lg:inline px-sm py-xs rounded-full bg-matte-black text-acid-yellow font-label text-label-md tabular-nums">
              Lv.{liveUser?.level ?? 14}
            </span>
          </Link>
        </div>
      </header>

      <main className="flex flex-col gap-lg lg:gap-xl">
        {/* Top Row: 3 Metric Bento Cards */}
        <section
          aria-label="Key Sync and Score Metrics"
          className="flex lg:grid lg:grid-cols-12 gap-md lg:gap-xl overflow-x-auto no-scrollbar snap-x pb-xs lg:pb-0 items-stretch"
        >
          {/* 1. Warm Cream-Gold Gradient Card: Total Synced Time */}
          <article
            onMouseEnter={() =>
              reactMascot(
                "happy",
                `สะสมเวลาเรียนรวม ${formatHoursMinutes(
                  totalSec
                )} แล้ว! ซิงก์ไร้รอยต่อทั้ง Desktop และ Mobile เลย!`
              )
            }
            className="min-w-[275px] lg:min-w-0 snap-start lg:col-span-4 bg-gradient-to-br from-acid-yellow-soft to-acid-yellow text-on-acid-yellow rounded-2xl p-xl lg:p-2xl shadow-[0_10px_28px_rgba(0,0,0,0.24)] flex flex-col justify-between gap-md lg:gap-lg bento-card-hover sheen-hover"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md lg:text-title-lg">
                Total Synced Time
              </h2>
              <span className="w-9 h-9 rounded-full bg-on-acid-yellow/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-title-md">
                  sync
                </span>
              </span>
            </div>
            <p className="font-metric text-display-lg-mobile lg:text-display-lg tabular-nums">
              {formatHoursMinutes(totalSec)}
            </p>
            <div className="flex flex-wrap items-center gap-xs lg:gap-sm">
              <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-matte-black text-on-matte-black font-label text-label-md tabular-nums">
                <span className="material-symbols-outlined text-body-sm">
                  laptop_mac
                </span>
                <span>Desktop {formatHoursMinutes(desktopSec)}</span>
              </span>
              <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-card-surface text-on-card-surface font-label text-label-md tabular-nums">
                <span className="material-symbols-outlined text-body-sm">
                  smartphone
                </span>
                <span>Mobile {formatHoursMinutes(mobileSec)}</span>
              </span>
            </div>
          </article>

          {/* 2. Dark Slate Card: Estimated TOEIC Score */}
          <article
            onMouseEnter={() =>
              reactMascot(
                "happy",
                `คะแนน TOEIC คาดการณ์อยู่ที่ ${
                  data?.estimated_toeic ?? 765
                } / 990 (+${data?.toeic_delta ?? 45} pts) ทะลุเป้า 750+ แล้ว!`
              )
            }
            className="min-w-[265px] lg:min-w-0 snap-start lg:col-span-4 bg-card-surface border border-outline-subtle/70 text-on-card-surface rounded-2xl p-xl lg:p-2xl shadow-[0_10px_28px_rgba(0,0,0,0.24)] flex flex-col justify-between gap-md bento-card-hover"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md lg:text-title-lg">
                Estimated TOEIC Score
              </h2>
              <span className="px-md py-xs rounded-full bg-sync-green-tint text-on-sync-green-tint font-label text-label-md tabular-nums">
                +{data?.toeic_delta ?? 45} pts
              </span>
            </div>
            <div className="flex items-center justify-between gap-lg">
              <div>
                <p className="font-metric text-display-lg-mobile lg:text-display-lg tabular-nums">
                  {data?.estimated_toeic ?? 765}{" "}
                  <span className="text-body-md lg:text-title-lg text-text-secondary">
                    / 990
                  </span>
                </p>
                <p className="text-body-sm text-text-secondary mt-xs">
                  {(data?.estimated_toeic ?? 765) >=
                  (liveUser?.target_toeic ?? 750)
                    ? `Target goal: ${liveUser?.target_toeic ?? 750}+ cleared`
                    : `Target goal: ${liveUser?.target_toeic ?? 750}+ in progress`}
                </p>
              </div>
              {/* Wish Steel & Berry Crimson Arc Gauge */}
              <svg
                className="hidden sm:block w-28 h-20 shrink-0"
                viewBox="0 0 120 76"
                aria-label="TOEIC score gauge"
              >
                <path
                  d="M14 66 A 46 46 0 0 1 106 66"
                  fill="none"
                  stroke="#2D343D"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <path
                  d="M14 66 A 46 46 0 0 1 94 34"
                  fill="none"
                  stroke="#5B8498"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <path
                  d="M60 20 A 46 46 0 0 1 94 34"
                  fill="none"
                  stroke="#96291C"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <text
                  x="60"
                  y="64"
                  textAnchor="middle"
                  fill="#F3F4F6"
                  fontFamily="Plus Jakarta Sans"
                  fontWeight="700"
                  fontSize="14"
                >
                  {data?.toeic_pct ?? 77}%
                </text>
              </svg>
            </div>
          </article>

          {/* 3. Holly Petrol Card with Snowy Backdrop: Exit Exam Readiness */}
          <article
            onMouseEnter={() =>
              reactMascot(
                "encourage",
                `ความพร้อมสอบ Exit Exam อยู่ที่ ${
                  data?.exit_readiness ?? 84
                }% เกินเกณฑ์ B2 (70%) แล้ว ลองกดลูกศรทำ Mock Test ทดสอบได้เลย!`
              )
            }
            className="min-w-[265px] lg:min-w-0 snap-start lg:col-span-4 bg-matte-black border border-slate-mid/40 text-on-matte-black rounded-2xl p-xl lg:p-2xl shadow-[0_10px_28px_rgba(0,0,0,0.24)] relative overflow-hidden flex flex-col justify-between gap-md lg:gap-lg bento-card-hover sheen-hover"
          >
            <img
              src="/images/winter-hero.png"
              alt="Snowy mountain sunrise backdrop"
              className="absolute inset-0 w-full h-full object-cover object-center opacity-25 pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-matte-black/95 via-matte-black/80 to-matte-black/70 pointer-events-none" />

            <div className="relative z-10 flex items-center justify-between">
              <h2 className="font-title text-title-md lg:text-title-lg">
                Exit Exam Readiness
              </h2>
              <span
                className={`px-md py-xs rounded-full font-label text-label-md ${
                  data?.ready_to_pass ?? true
                    ? "bg-sync-green-tint text-on-sync-green-tint"
                    : "bg-acid-yellow text-on-acid-yellow"
                }`}
              >
                {data?.ready_to_pass ?? true ? "Ready to Pass" : "Keep Training"}
              </span>
            </div>
            <div className="relative z-10 flex items-end justify-between">
              <div>
                <p className="font-metric text-display-lg-mobile lg:text-display-lg text-acid-yellow tabular-nums">
                  {data?.exit_readiness ?? 84}%
                </p>
                <p className="text-body-sm text-dark-muted mt-xs">
                  University B2 threshold: {data?.exit_threshold ?? 70}%
                </p>
              </div>
              <button
                type="button"
                disabled={startingDrill}
                onClick={() => startTargetedQuest("mock_test")}
                aria-label="Take Exit Mock Test"
                title="Take Exit Exam Mock Test"
                className="w-11 h-11 lg:w-12 lg:h-12 rounded-full bg-berry text-on-berry border border-acid-yellow/35 flex items-center justify-center hover:bg-berry-soft shadow-[0_6px_18px_rgba(150,41,28,0.45)] pill-interactive"
              >
                <span className="material-symbols-outlined text-headline-md">
                  arrow_forward
                </span>
              </button>
            </div>
          </article>
        </section>

        {/* Middle Row: Daily Study Activity (60%) + Skill Mastery (40%) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-lg lg:gap-xl items-stretch">
          {/* Left 60% (7 cols): Daily Study Activity */}
          <article className="lg:col-span-7 bg-card-surface border border-outline-subtle/70 text-on-card-surface rounded-2xl p-xl lg:p-2xl shadow-[0_10px_28px_rgba(0,0,0,0.22)] flex flex-col justify-between gap-lg lg:gap-xl bento-card-hover">
            <div className="flex flex-wrap items-center justify-between gap-sm">
              <div>
                <h2 className="font-title text-title-md lg:text-title-lg">
                  Daily Study Activity
                </h2>
                <p className="text-body-sm text-text-secondary">
                  ชี้เมาส์ที่แต่ละแท่งวันเพื่อดูเวลาเรียนแยกตาม Desktop &amp; Mobile
                </p>
              </div>
              <div className="flex items-center gap-md">
                <span className="inline-flex items-center gap-xs text-label-md font-label text-on-card-surface">
                  <span className="w-2.5 h-2.5 rounded-full bg-matte-black border border-slate-mid" />
                  <span>Desktop</span>
                </span>
                <span className="inline-flex items-center gap-xs text-label-md font-label text-on-card-surface">
                  <span className="w-2.5 h-2.5 rounded-full bg-acid-yellow border border-matte-black" />
                  <span>Mobile</span>
                </span>
              </div>
            </div>

            {/* Clean 7-Day Interactive Stacked Bar Chart */}
            <div className="grid grid-cols-7 gap-sm lg:gap-md items-end h-40 lg:h-48 pt-xl">
              {(
                data?.daily_activity ?? [
                  { day: "Mon", short: "M", desktop_min: 42, mobile_min: 35, is_today: false },
                  { day: "Tue", short: "T", desktop_min: 48, mobile_min: 24, is_today: false },
                  { day: "Wed", short: "W", desktop_min: 30, mobile_min: 30, is_today: false },
                  { day: "Thu", short: "T", desktop_min: 55, mobile_min: 42, is_today: true },
                  { day: "Fri", short: "F", desktop_min: 36, mobile_min: 27, is_today: false },
                  { day: "Sat", short: "S", desktop_min: 42, mobile_min: 48, is_today: false },
                  { day: "Sun", short: "S", desktop_min: 30, mobile_min: 18, is_today: false },
                ]
              ).map((item) => {
                const mobHeight = Math.max(
                  16,
                  Math.min(68, Math.round(item.mobile_min * 1.2))
                );
                const deskHeight = Math.max(
                  20,
                  Math.min(82, Math.round(item.desktop_min * 1.25))
                );
                const isHovered = hoveredDay === item.day;

                return (
                  <div
                    key={item.day}
                    onMouseEnter={() => {
                      setHoveredDay(item.day);
                      reactMascot(
                        "happy",
                        `วัน ${item.day}: เรียนบน Desktop ${
                          item.desktop_min
                        } นาที + Mobile ${item.mobile_min} นาที (รวม ${
                          item.desktop_min + item.mobile_min
                        } นาที)!`
                      );
                    }}
                    onMouseLeave={() => setHoveredDay(null)}
                    className="relative flex flex-col items-center gap-xs lg:gap-sm h-full justify-end group cursor-pointer"
                  >
                    {isHovered && (
                      <span className="absolute -top-6 px-sm py-0.5 rounded-full bg-berry text-on-berry font-metric text-label-sm tabular-nums whitespace-nowrap shadow-md animate-bubble-pop">
                        {item.desktop_min + item.mobile_min}m
                      </span>
                    )}
                    <div className="w-full max-w-[26px] lg:max-w-[36px] flex flex-col gap-xs items-center transition-transform duration-200 group-hover:-translate-y-1.5 group-hover:scale-105">
                      <div
                        style={{ height: `${mobHeight}px` }}
                        className="w-full rounded-t-sm bg-acid-yellow group-hover:bg-acid-yellow-soft transition-all duration-surface-enter"
                      />
                      <div
                        style={{ height: `${deskHeight}px` }}
                        className="w-full rounded-b-sm bg-matte-black group-hover:bg-slate-mid transition-all duration-surface-enter"
                      />
                    </div>
                    <span
                      className={`text-label-md font-label transition-colors ${
                        item.is_today || isHovered
                          ? "text-acid-yellow"
                          : "text-text-secondary"
                      }`}
                    >
                      <span className="hidden sm:inline">{item.day}</span>
                      <span className="sm:hidden">{item.short}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </article>

          {/* Right 40% (5 cols): Skill Mastery + 1-Click Fix Weakest + Mascot Coach */}
          <article className="lg:col-span-5 bg-card-surface border border-outline-subtle/70 text-on-card-surface rounded-2xl p-xl lg:p-2xl shadow-[0_10px_28px_rgba(0,0,0,0.22)] flex flex-col justify-between gap-lg bento-card-hover">
            <div className="flex items-center justify-between gap-sm">
              <div>
                <h2 className="font-title text-title-md lg:text-title-lg">
                  Skill Mastery
                </h2>
                <p className="text-label-md text-text-secondary">
                  Weakest: {data?.weakest?.label ?? "Writing & Clauses"}
                </p>
              </div>
              <button
                type="button"
                disabled={startingDrill}
                onClick={() => startTargetedQuest("weakness_drill")}
                className="px-lg py-xs rounded-full bg-matte-black text-on-matte-black border border-acid-yellow/40 font-label text-label-md hover:bg-berry pill-interactive shrink-0"
              >
                Fix Weakest
              </button>
            </div>

            <div className="flex flex-col gap-md lg:gap-lg">
              {skillEntries.map((sk) => {
                const isLowest = sk.pct === minSkillPct;
                return (
                  <div
                    key={sk.key}
                    onMouseEnter={() =>
                      reactMascot(
                        isLowest ? "encourage" : "happy",
                        isLowest
                          ? `${sk.label} ตอนนี้อยู่ที่ ${sk.pct}% กดปุ่ม Fix Weakest ด้านบนเพื่อซ้อมเจาะจุดอ่อนกับพี่หมีได้เลย!`
                          : `${sk.label} แข็งแกร่งมาก (${sk.pct}%) รักษามาตรฐานนี้ไว้เลยนะ!`
                      )
                    }
                    className="flex flex-col gap-xs group cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-label text-label-md lg:text-label-lg group-hover:text-acid-yellow transition-colors">
                        {sk.label}
                      </span>
                      <span
                        className={`font-metric text-label-md tabular-nums ${
                          isLowest
                            ? "text-on-error-tint"
                            : "text-on-card-surface"
                        }`}
                      >
                        {sk.pct}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 lg:h-3 rounded-full bg-canvas-bg overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-surface-enter group-hover:brightness-125 ${
                          isLowest
                            ? "bg-gradient-to-r from-berry to-acid-yellow"
                            : "bg-berry"
                        }`}
                        style={{ width: `${sk.pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Inline Mascot Study Coach Nudge */}
            <div className="rounded-xl bg-canvas-bg border border-outline-subtle/70 px-md py-sm flex items-center gap-md">
              <MascotAvatar size="sm" showSecondaryInDuo={false} />
              <p className="text-label-md text-text-secondary leading-snug">
                <strong className="text-acid-yellow">คำแนะนำคู่หู:</strong>{" "}
                อัปสกิล{" "}
                <span className="text-on-card-surface">
                  {data?.weakest?.label ?? "Writing & Clauses"}
                </span>{" "}
                อีกเพียง +12% จะดันคะแนนรวมทะลุ 800+ ได้ไวที่สุด!
              </p>
            </div>
          </article>
        </section>

        {/* Bottom Row: Recent Synced Sessions */}
        <section className="bg-card-surface border border-outline-subtle/70 text-on-card-surface rounded-2xl p-xl lg:p-2xl shadow-[0_10px_28px_rgba(0,0,0,0.22)] flex flex-col gap-md lg:gap-lg">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md lg:text-title-lg">
              Recent Synced Sessions
            </h2>
            <span className="font-label text-label-md text-text-secondary">
              Auto-saved across devices
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-md lg:gap-lg">
            {(data?.recent_sessions ?? []).map((sess) => (
              <div
                key={sess.id}
                onClick={() => router.push(`/result?session_id=${sess.id}`)}
                onMouseEnter={() =>
                  reactMascot(
                    "idle",
                    `คลิกเพื่อย้อนดูเฉลยของด่าน "${sess.title}" ที่ซิงก์จาก ${sess.device_type} ได้เลย!`
                  )
                }
                className="cursor-pointer group flex items-center justify-between gap-md p-md lg:p-lg rounded-xl bg-canvas-bg border border-outline-subtle/60 hover:border-acid-yellow/50 bento-card-hover"
              >
                <div className="flex items-center gap-sm lg:gap-md">
                  <span className="w-10 h-10 rounded-full bg-card-surface text-on-card-surface group-hover:bg-matte-black group-hover:text-acid-yellow flex items-center justify-center shrink-0 transition-colors">
                    <span className="material-symbols-outlined text-title-md">
                      {sess.device_type === "mobile"
                        ? "smartphone"
                        : "laptop_mac"}
                    </span>
                  </span>
                  <div>
                    <p className="font-label text-label-md lg:text-label-lg group-hover:text-acid-yellow transition-colors">
                      {sess.title}
                    </p>
                    <p className="text-label-md lg:text-body-sm text-text-secondary tabular-nums capitalize">
                      {formatSessionDelta(sess.duration_sec)} •{" "}
                      {sess.device_type}
                    </p>
                  </div>
                </div>
                <span className="px-md py-xs rounded-full bg-acid-yellow text-on-acid-yellow font-label text-label-md tabular-nums shrink-0">
                  +{sess.xp_earned} XP
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </AppShell>
  );
}
