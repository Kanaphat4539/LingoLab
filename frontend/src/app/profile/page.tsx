"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { useSync } from "@/context/SyncContext";
import {
  getCharacterMeta,
  MascotCharacter,
  useMascot,
} from "@/context/MascotContext";
import { ActiveSessionSummary, apiFetch, UserProfile } from "@/lib/api";
import { formatHoursMinutes } from "@/lib/format";
import {
  AVATAR_FRAMES,
  AVATAR_PRESETS,
  AvatarFrameId,
  BANNER_THEMES,
  BannerThemeId,
  buildDiceBearAvatarUrl,
  getBannerMeta,
  getFrameMeta,
  getTitleBadgeMeta,
  resolveUserAvatar,
  TITLE_BADGES,
  TitleBadgeId,
} from "@/lib/profile";

type StudioTab = "avatar" | "theme" | "identity";

interface DashboardSnapshot {
  estimated_toeic: number;
  exit_readiness: number;
  ready_to_pass: boolean;
  skill_mastery: {
    listening: number;
    reading: number;
    grammar: number;
    writing: number;
  };
}

const MOTTO_SUGGESTIONS = [
  "เก็บ XP ทุกวัน เป้าหมายพิชิต TOEIC 750+ & Exit Exam แบบซิงก์ทุกอุปกรณ์",
  "ซ้อมวันละนิดบนมือถือ กลับมาลุยข้อสอบชุดใหญ่ต่อบนคอม!",
  "โฟกัส Grammar & Listening เก็บ Daily Streak ไม่ให้ขาด!",
];

const TARGET_PRESETS = [600, 700, 750, 850, 900];

export default function ProfilePage() {
  const router = useRouter();
  const {
    user,
    wsConnected,
    dbMode,
    loadingAuth,
    updateLocalUser,
  } = useSync();
  const { character, setCharacter, reactMascot, setShowSheetModal } =
    useMascot();

  const [activeTab, setActiveTab] = useState<StudioTab>("avatar");
  const [stats, setStats] = useState<DashboardSnapshot | null>(null);

  // Editable draft state
  const [displayName, setDisplayName] = useState("Alex Chen");
  const [shortName, setShortName] = useState("Alex");
  const [bio, setBio] = useState(MOTTO_SUGGESTIONS[0]);
  const [avatarUrl, setAvatarUrl] = useState("/images/avatar_1.png");
  const [customSeed, setCustomSeed] = useState("AlexChen");
  const [avatarFrame, setAvatarFrame] = useState<AvatarFrameId>("acid_gold");
  const [bannerTheme, setBannerTheme] = useState<BannerThemeId>("winter_peak");
  const [titleBadge, setTitleBadge] =
    useState<TitleBadgeId>("toeic_challenger");
  const [targetToeic, setTargetToeic] = useState<number>(750);
  const [mascotBuddy, setMascotBuddy] = useState<MascotCharacter>("duo");

  const [hydratedUserId, setHydratedUserId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!loadingAuth && !window.localStorage.getItem("lingolab_token")) {
      router.replace("/login");
      return;
    }
    apiFetch<DashboardSnapshot>("/api/analytics/dashboard")
      .then((res) => setStats(res))
      .catch(() => {
        // Keep graceful fallback if dashboard stats haven't loaded yet
      });
  }, [loadingAuth, router]);

  // Hydrate draft form whenever authenticated user arrives
  useEffect(() => {
    if (!user) return;
    if (hydratedUserId === user.id) return;
    setDisplayName(user.display_name || "Alex Chen");
    setShortName(user.short_name || "Alex");
    setBio(
      user.bio ||
        "เก็บ XP ทุกวัน เป้าหมายพิชิต TOEIC 750+ & Exit Exam แบบซิงก์ทุกอุปกรณ์"
    );
    setAvatarUrl(resolveUserAvatar(user.avatar_url));
    setCustomSeed(
      (user.short_name || user.display_name || "LingoLab").replace(/\s+/g, "")
    );
    setAvatarFrame((user.avatar_frame as AvatarFrameId) || "acid_gold");
    setBannerTheme((user.banner_theme as BannerThemeId) || "winter_peak");
    setTitleBadge((user.title_badge as TitleBadgeId) || "toeic_challenger");
    setTargetToeic(user.target_toeic || 750);
    const initialMascot =
      (user.mascot_buddy as MascotCharacter) || character || "duo";
    setMascotBuddy(initialMascot);
    setHydratedUserId(user.id);
  }, [user, hydratedUserId, character]);

  const isDirty = useMemo(() => {
    if (!user) return false;
    return (
      displayName.trim() !== (user.display_name || "") ||
      shortName.trim() !== (user.short_name || "") ||
      bio.trim() !==
        (user.bio ||
          "เก็บ XP ทุกวัน เป้าหมายพิชิต TOEIC 750+ & Exit Exam แบบซิงก์ทุกอุปกรณ์") ||
      avatarUrl !== resolveUserAvatar(user.avatar_url) ||
      avatarFrame !== (user.avatar_frame || "acid_gold") ||
      bannerTheme !== (user.banner_theme || "winter_peak") ||
      titleBadge !== (user.title_badge || "toeic_challenger") ||
      targetToeic !== (user.target_toeic || 750) ||
      mascotBuddy !== (user.mascot_buddy || "duo")
    );
  }, [
    user,
    displayName,
    shortName,
    bio,
    avatarUrl,
    avatarFrame,
    bannerTheme,
    titleBadge,
    targetToeic,
    mascotBuddy,
  ]);

  const handleResetDraft = () => {
    if (!user) return;
    setDisplayName(user.display_name || "Alex Chen");
    setShortName(user.short_name || "Alex");
    setBio(
      user.bio ||
        "เก็บ XP ทุกวัน เป้าหมายพิชิต TOEIC 750+ & Exit Exam แบบซิงก์ทุกอุปกรณ์"
    );
    setAvatarUrl(resolveUserAvatar(user.avatar_url));
    setAvatarFrame((user.avatar_frame as AvatarFrameId) || "acid_gold");
    setBannerTheme((user.banner_theme as BannerThemeId) || "winter_peak");
    setTitleBadge((user.title_badge as TitleBadgeId) || "toeic_challenger");
    setTargetToeic(user.target_toeic || 750);
    const savedMascot = (user.mascot_buddy as MascotCharacter) || "duo";
    setMascotBuddy(savedMascot);
    setCharacter(savedMascot);
    setErrorMsg(null);
    setSaveNotice(null);
    reactMascot("idle", "รีเซ็ตค่าตกแต่งกลับเป็นโปรไฟล์ล่าสุดให้แล้วนะ!");
  };

  const handleRandomizeIllustration = () => {
    const seeds = [
      "BarnabyScholar",
      "SproutChampion",
      "ToeicAce990",
      "SyncMaster",
      "NightOwlLab",
      "CampusLegend",
    ];
    const picked = `${
      seeds[Math.floor(Math.random() * seeds.length)]
    }${Math.floor(10 + Math.random() * 89)}`;
    setCustomSeed(picked);
    setAvatarUrl(buildDiceBearAvatarUrl(picked));
    reactMascot("happy", "ว้าว! สุ่มลายเส้นอวาตาร์ใหม่สุดเท่ให้แล้ว ลองดูที่การ์ดสิ!");
  };

  const handleSaveProfile = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!displayName.trim()) {
      setErrorMsg("กรุณากรอกชื่อที่ใช้แสดง (Display Name)");
      setActiveTab("identity");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setSaveNotice(null);

    try {
      const res = await apiFetch<{
        user: UserProfile;
        active_session: ActiveSessionSummary | null;
        db_mode: string;
      }>("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({
          display_name: displayName.trim(),
          short_name:
            shortName.trim() || displayName.trim().split(" ")[0].slice(0, 20),
          bio: bio.trim(),
          avatar_url: avatarUrl,
          avatar_frame: avatarFrame,
          banner_theme: bannerTheme,
          title_badge: titleBadge,
          target_toeic: targetToeic,
          mascot_buddy: mascotBuddy,
        }),
      });

      updateLocalUser(res.user, res.active_session, res.db_mode);
      setCharacter(mascotBuddy);
      setSaveNotice("บันทึกและซิงก์โปรไฟล์เรียบร้อยแล้ว!");
      reactMascot(
        "happy",
        `อัปเดตโปรไฟล์ของ ${res.user.short_name} เรียบร้อย! เท่สุดๆ พร้อมลุยด่านต่อไปเลย!`,
        { subLabel: "Profile Synced", burst: true }
      );
      setTimeout(() => {
        setSaveNotice(null);
      }, 4000);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "ไม่สามารถบันทึกโปรไฟล์ได้"
      );
      reactMascot(
        "encourage",
        "อุ๊ย! บันทึกไม่สำเร็จ ลองเช็กข้อมูลแล้วกดบันทึกอีกครั้งนะ"
      );
    } finally {
      setSaving(false);
    }
  };

  const frameMeta = getFrameMeta(avatarFrame);
  const bannerMeta = getBannerMeta(bannerTheme);
  const badgeMeta = getTitleBadgeMeta(titleBadge);
  const buddyMeta = getCharacterMeta(mascotBuddy);

  const level = user?.level ?? 14;
  const xp = user?.xp ?? 4720;
  const xpInCurrentLevel = xp % 500;
  const xpProgressPct = Math.min(100, Math.round((xpInCurrentLevel / 500) * 100));
  const streak = user?.daily_streak ?? 7;
  const desktopSec = user?.desktop_sec ?? 14 * 3600;
  const mobileSec = user?.mobile_sec ?? 10 * 3600 + 15 * 60;
  const totalSec = desktopSec + mobileSec;
  const estimatedToeic = stats?.estimated_toeic ?? 735;
  const scoreGap = Math.max(0, targetToeic - estimatedToeic);

  return (
    <AppShell>
      {/* Top Bar */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-md lg:gap-xl">
        <div className="flex flex-col gap-xs">
          <div className="flex items-center gap-sm">
            <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-card-surface">
              Profile Studio
            </h1>
            <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-sync-green-tint border border-sync-green/30 text-on-sync-green-tint font-label text-label-sm">
              <span
                className={`w-2 h-2 rounded-full bg-sync-green ${
                  wsConnected ? "animate-pulse" : ""
                }`}
              />
              <span>{wsConnected ? "Live Sync" : "Ready"}</span>
            </span>
          </div>
          <p className="text-body-sm lg:text-body-md text-text-secondary [text-wrap:pretty]">
            ตกแต่งการ์ดผู้เรียน กรอบอวาตาร์ ฉายา และเป้าหมายคะแนนสอบ ซิงก์อัตโนมัติทุกอุปกรณ์
          </p>
        </div>

        <div className="flex items-center gap-sm self-start sm:self-auto">
          {isDirty && (
            <button
              type="button"
              onClick={handleResetDraft}
              disabled={saving}
              className="px-lg py-sm rounded-full bg-card-surface border border-outline-subtle text-text-secondary hover:text-on-card-surface hover:border-slate-mid font-label text-label-md pill-interactive disabled:opacity-50"
            >
              รีเซ็ต
            </button>
          )}
          <button
            type="button"
            onClick={() => handleSaveProfile()}
            disabled={saving || !isDirty}
            className={
              isDirty
                ? "inline-flex items-center gap-xs px-xl py-sm rounded-full bg-berry hover:bg-berry-soft text-on-berry border border-acid-yellow/35 shadow-[0_8px_24px_rgba(150,41,28,0.42)] font-label text-label-lg pill-interactive disabled:opacity-50"
                : "inline-flex items-center gap-xs px-xl py-sm rounded-full bg-card-surface text-text-secondary border border-outline-subtle font-label text-label-lg cursor-default opacity-80"
            }
          >
            <span className="material-symbols-outlined text-title-md">
              {saving ? "sync" : isDirty ? "save" : "check_circle"}
            </span>
            <span>
              {saving
                ? "กำลังบันทึก..."
                : isDirty
                ? "บันทึกโปรไฟล์"
                : "บันทึกครบแล้ว"}
            </span>
          </button>
        </div>
      </header>

      {/* Feedback Banner */}
      {(saveNotice || errorMsg) && (
        <div
          role="status"
          className={
            errorMsg
              ? "px-xl py-md rounded-xl bg-error-tint border border-berry text-on-error-tint flex items-center justify-between gap-md animate-bubble-pop"
              : "px-xl py-md rounded-xl bg-sync-green-tint border border-sync-green/40 text-on-sync-green-tint flex items-center justify-between gap-md animate-bubble-pop"
          }
        >
          <div className="flex items-center gap-sm">
            <span className="material-symbols-outlined icon-filled text-title-md">
              {errorMsg ? "error" : "verified"}
            </span>
            <span className="font-label text-label-lg">
              {errorMsg || saveNotice}
            </span>
          </div>
          <span className="text-label-sm opacity-80">
            {dbMode === "mongodb" ? "Synced to MongoDB" : "Saved to Local Store"}
          </span>
        </div>
      )}

      {/* 12-Column Bento Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg lg:gap-xl items-start">
        {/* LEFT 5 COLS: Live Player Identity Card & Milestones */}
        <div className="lg:col-span-5 flex flex-col gap-lg lg:sticky lg:top-2xl">
          <section
            aria-label="Live Player Card Preview"
            className="bg-card-surface border border-outline-subtle/80 rounded-2xl overflow-hidden shadow-[0_20px_48px_rgba(0,0,0,0.4)] sheen-hover"
          >
            {/* Customizable Banner Header */}
            <div className="relative h-44 w-full overflow-hidden">
              {bannerMeta.imageSrc && (
                <img
                  src={bannerMeta.imageSrc}
                  alt={bannerMeta.label}
                  className="absolute inset-0 w-full h-full object-cover object-center opacity-75"
                />
              )}
              <div className={`absolute inset-0 ${bannerMeta.gradientClass}`} />
              <div
                className={`absolute -right-10 -top-10 w-44 h-44 rounded-full blur-2xl pointer-events-none ${bannerMeta.accentOrbClass}`}
              />

              {/* Top Floating Pills inside Banner */}
              <div className="relative z-10 p-xl flex items-center justify-between gap-sm">
                <span
                  className={`inline-flex items-center gap-xs px-md py-xs rounded-full backdrop-blur-md border font-label text-label-sm ${bannerMeta.pillClass}`}
                >
                  <span className="material-symbols-outlined icon-filled text-body-md">
                    auto_awesome
                  </span>
                  <span>Live Card Preview</span>
                </span>

                <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-canvas-bg/80 backdrop-blur-md border border-white/15 text-acid-yellow font-label text-label-md tabular-nums">
                  <span className="material-symbols-outlined icon-filled text-body-md">
                    bolt
                  </span>
                  <span>Lv.{level}</span>
                </span>
              </div>
            </div>

            {/* Avatar + Mascot Stage Overlap */}
            <div className="px-xl pb-xl lg:px-2xl lg:pb-2xl relative">
              <div className="-mt-14 mb-md flex items-end justify-between gap-md">
                <div className="relative">
                  <div
                    className={`w-24 h-24 lg:w-28 lg:h-28 rounded-full overflow-hidden bg-canvas-bg transition-all duration-surface-enter ${frameMeta.ringClass}`}
                  >
                    <img
                      src={avatarUrl}
                      alt={displayName || "Player Avatar"}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span
                    title={`Frame: ${frameMeta.label}`}
                    className={`absolute -bottom-1.5 right-0 px-sm py-0.5 rounded-full font-label text-label-sm shadow-[0_4px_12px_rgba(0,0,0,0.45)] ${frameMeta.chipClass}`}
                  >
                    #{shortName || "Learner"}
                  </span>
                </div>

                {/* Active Mascot Buddy on Card */}
                <button
                  type="button"
                  onClick={() => {
                    setShowSheetModal(true);
                  }}
                  title={`คู่หูประจำตัว: ${buddyMeta.name}`}
                  className="flex items-center gap-xs px-md py-xs rounded-full bg-canvas-bg/95 border border-outline-subtle hover:border-acid-yellow/50 pill-interactive"
                >
                  <div className="flex items-center -space-x-2">
                    {(mascotBuddy === "bear" || mascotBuddy === "duo") && (
                      <img
                        src="/mascots/bear-happy.png"
                        alt="Barnaby"
                        className="w-9 h-9 object-contain"
                      />
                    )}
                    {(mascotBuddy === "chibi" || mascotBuddy === "duo") && (
                      <img
                        src="/mascots/chibi-happy.png"
                        alt="Sprout"
                        className="w-8 h-8 object-contain"
                      />
                    )}
                  </div>
                  <div className="text-left pr-xs">
                    <p className="font-label text-label-sm text-acid-yellow leading-tight">
                      {buddyMeta.name}
                    </p>
                    <p className="text-label-sm text-text-secondary leading-tight">
                      {buddyMeta.role}
                    </p>
                  </div>
                </button>
              </div>

              {/* Identity & Title Badge */}
              <div className="flex flex-col gap-sm">
                <div className="flex flex-wrap items-center gap-sm">
                  <h2 className="font-headline text-headline-md text-on-card-surface">
                    {displayName.trim() || "LingoLab Learner"}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-xs px-md py-xs rounded-full font-label text-label-sm ${badgeMeta.pillClass}`}
                  >
                    <span className="material-symbols-outlined icon-filled text-body-sm">
                      {badgeMeta.icon}
                    </span>
                    <span>{badgeMeta.label}</span>
                  </span>
                </div>

                <p className="text-label-md text-text-secondary">
                  {user?.email || "alex.chen@university.edu"}
                </p>

                {/* Motto / Bio Quote Box */}
                <div className="mt-xs p-md rounded-xl bg-canvas-bg/80 border border-outline-subtle/70">
                  <p className="text-body-md text-dark-muted [text-wrap:pretty]">
                    “{bio.trim() || "พร้อมอัปเลเวลพิชิตคะแนนสอบทุกวัน!"}”
                  </p>
                </div>
              </div>

              {/* XP Progress Bar */}
              <div className="mt-lg flex flex-col gap-xs">
                <div className="flex items-center justify-between text-label-md">
                  <span className="font-label text-on-card-surface tabular-nums">
                    {xp.toLocaleString()} XP Total
                  </span>
                  <span className="text-text-secondary tabular-nums">
                    อีก {500 - xpInCurrentLevel} XP สู่ Lv.{level + 1}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-canvas-bg overflow-hidden border border-outline-subtle/60">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-matte-black via-slate-mid to-acid-yellow transition-all duration-surface-enter"
                    style={{ width: `${Math.max(8, xpProgressPct)}%` }}
                  />
                </div>
              </div>

              {/* 3 Core Player Metrics */}
              <div className="mt-lg grid grid-cols-3 gap-sm">
                <div className="p-md rounded-xl bg-canvas-bg border border-outline-subtle/60 flex flex-col gap-xs">
                  <span className="text-label-sm text-text-secondary flex items-center gap-xs">
                    <span className="material-symbols-outlined icon-filled text-berry-soft text-body-md">
                      local_fire_department
                    </span>
                    Streak
                  </span>
                  <span className="font-metric text-metric-md text-on-card-surface tabular-nums">
                    {streak}d
                  </span>
                </div>

                <div className="p-md rounded-xl bg-canvas-bg border border-outline-subtle/60 flex flex-col gap-xs">
                  <span className="text-label-sm text-text-secondary flex items-center gap-xs">
                    <span className="material-symbols-outlined icon-filled text-acid-yellow text-body-md">
                      flag
                    </span>
                    Target
                  </span>
                  <span className="font-metric text-metric-md text-acid-yellow tabular-nums">
                    {targetToeic}
                  </span>
                </div>

                <div className="p-md rounded-xl bg-canvas-bg border border-outline-subtle/60 flex flex-col gap-xs">
                  <span className="text-label-sm text-text-secondary flex items-center gap-xs">
                    <span className="material-symbols-outlined icon-filled text-slate-mid text-body-md">
                      schedule
                    </span>
                    Synced
                  </span>
                  <span className="font-metric text-title-md text-on-card-surface tabular-nums leading-tight mt-0.5">
                    {formatHoursMinutes(totalSec)}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Unlocked Player Honours Card */}
          <section className="bg-card-surface border border-outline-subtle/70 rounded-2xl p-xl flex flex-col gap-md">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-md text-on-card-surface flex items-center gap-xs">
                <span className="material-symbols-outlined icon-filled text-acid-yellow text-title-lg">
                  military_tech
                </span>
                <span>Unlocked Honours</span>
              </h3>
              <span className="text-label-sm text-text-secondary font-label">
                Real Account Milestones
              </span>
            </div>

            <div className="grid grid-cols-2 gap-sm">
              <div className="p-md rounded-xl bg-canvas-bg border border-outline-subtle/60 flex items-center gap-sm">
                <div className="w-9 h-9 rounded-full bg-berry/20 text-berry-soft border border-berry/40 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined icon-filled text-title-md">
                    local_fire_department
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="font-label text-label-md text-on-card-surface truncate tabular-nums">
                    {streak}-Day Streak
                  </p>
                  <p className="text-label-sm text-text-secondary truncate">
                    เข้าเรียนต่อเนื่อง
                  </p>
                </div>
              </div>

              <div className="p-md rounded-xl bg-canvas-bg border border-outline-subtle/60 flex items-center gap-sm">
                <div className="w-9 h-9 rounded-full bg-matte-black text-acid-yellow border border-slate-mid/40 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined icon-filled text-title-md">
                    devices
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="font-label text-label-md text-on-card-surface truncate">
                    Dual-Device Sync
                  </p>
                  <p className="text-label-sm text-text-secondary truncate tabular-nums">
                    คอม {formatHoursMinutes(desktopSec)} • มือถือ{" "}
                    {formatHoursMinutes(mobileSec)}
                  </p>
                </div>
              </div>

              <div className="p-md rounded-xl bg-canvas-bg border border-outline-subtle/60 flex items-center gap-sm">
                <div className="w-9 h-9 rounded-full bg-sync-green-tint text-on-sync-green-tint border border-sync-green/35 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined icon-filled text-title-md">
                    trending_up
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="font-label text-label-md text-on-card-surface truncate tabular-nums">
                    Est. {estimatedToeic} TOEIC
                  </p>
                  <p className="text-label-sm text-text-secondary truncate tabular-nums">
                    {scoreGap === 0
                      ? "ถึงเป้าหมายแล้ว!"
                      : `อีก ${scoreGap} คะแนนถึงเป้า`}
                  </p>
                </div>
              </div>

              <div className="p-md rounded-xl bg-canvas-bg border border-outline-subtle/60 flex items-center gap-sm">
                <div className="w-9 h-9 rounded-full bg-acid-yellow/15 text-acid-yellow border border-acid-yellow/35 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined icon-filled text-title-md">
                    verified
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="font-label text-label-md text-on-card-surface truncate tabular-nums">
                    Exit Readiness {stats?.exit_readiness ?? 78}%
                  </p>
                  <p className="text-label-sm text-text-secondary truncate">
                    {stats?.ready_to_pass ?? true
                      ? "ผ่านเกณฑ์มาตรฐาน"
                      : "กำลังเร่งสปีด"}
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT 7 COLS: Interactive Customization Studio */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 bg-card-surface border border-outline-subtle/70 rounded-2xl p-xl lg:p-2xl shadow-[0_16px_40px_rgba(0,0,0,0.32)] flex flex-col gap-xl"
        >
          {/* Studio Category Tabs */}
          <div
            role="tablist"
            aria-label="หมวดหมู่ตกแต่งโปรไฟล์"
            className="grid grid-cols-3 gap-xs p-xs rounded-full bg-canvas-bg border border-outline-subtle/70"
          >
            {(
              [
                {
                  id: "avatar",
                  label: "อวาตาร์ & กรอบ",
                  icon: "account_circle",
                },
                {
                  id: "theme",
                  label: "ธีมการ์ด & ฉายา",
                  icon: "palette",
                },
                {
                  id: "identity",
                  label: "ข้อมูล & เป้าหมาย",
                  icon: "tune",
                },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={
                    selected
                      ? "py-sm px-md rounded-full bg-matte-black text-on-matte-black font-label text-label-md lg:text-label-lg flex items-center justify-center gap-xs shadow-[0_4px_14px_rgba(24,79,97,0.45)] transition-all duration-state-change"
                      : "py-sm px-md rounded-full text-text-secondary hover:text-on-card-surface font-label text-label-md lg:text-label-lg flex items-center justify-center gap-xs transition-colors duration-state-change"
                  }
                >
                  <span
                    className={`material-symbols-outlined text-title-md ${
                      selected ? "icon-filled text-acid-yellow" : ""
                    }`}
                  >
                    {tab.icon}
                  </span>
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: AVATAR & FRAME */}
          {activeTab === "avatar" && (
            <div className="flex flex-col gap-xl">
              {/* Preset Avatar Grid */}
              <div className="flex flex-col gap-md">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-title text-title-lg text-on-card-surface">
                      เลือกรูปโปรไฟล์ (Character Portrait)
                    </h3>
                    <p className="text-body-sm text-text-secondary">
                      เลือกจากภาพคาแรกเตอร์ประจำห้องแล็บ หรือสุ่มลายเส้นเฉพาะตัวด้านล่าง
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-md">
                  {AVATAR_PRESETS.map((preset) => {
                    const active = avatarUrl === preset.url;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setAvatarUrl(preset.url);
                          reactMascot(
                            "happy",
                            `เปลี่ยนรูปเป็น "${preset.label}" แล้ว เข้ากับกรอบมากเลย!`
                          );
                        }}
                        className={
                          active
                            ? "p-md rounded-xl bg-matte-black/75 border-2 border-acid-yellow text-left flex items-center gap-md bento-card-hover"
                            : "p-md rounded-xl bg-canvas-bg border border-outline-subtle hover:border-slate-mid text-left flex items-center gap-md bento-card-hover"
                        }
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="w-14 h-14 rounded-full object-cover bg-card-surface shrink-0 border border-outline-subtle"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-label text-label-lg text-on-card-surface truncate">
                            {preset.label}
                          </p>
                          <p className="text-label-sm text-text-secondary truncate">
                            {preset.subLabel}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Notionists Illustrated Avatar Generator */}
              <div className="p-lg rounded-xl bg-canvas-bg border border-outline-subtle/80 flex flex-col sm:flex-row sm:items-center justify-between gap-md">
                <div className="flex items-center gap-md">
                  <img
                    src={buildDiceBearAvatarUrl(customSeed)}
                    alt="Illustrated Avatar Preview"
                    className="w-14 h-14 rounded-full object-cover bg-acid-yellow border border-outline-subtle shrink-0"
                  />
                  <div>
                    <h4 className="font-title text-title-md text-on-card-surface">
                      สร้างอวาตาร์ลายเส้นเฉพาะตัว (Illustrated Seed)
                    </h4>
                    <p className="text-body-sm text-text-secondary">
                      พิมพ์คำหรือชื่อเล่นเพื่อสร้างคาแรกเตอร์ที่ไม่ซ้ำใคร
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-sm">
                  <input
                    type="text"
                    value={customSeed}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomSeed(val);
                      setAvatarUrl(buildDiceBearAvatarUrl(val));
                    }}
                    placeholder="พิมพ์ชื่อ Seed..."
                    aria-label="Avatar generator seed"
                    className="w-36 sm:w-40 rounded-full bg-card-surface border border-outline-subtle px-lg py-sm text-body-sm text-on-card-surface focus:border-acid-yellow focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleRandomizeIllustration}
                    className="inline-flex items-center gap-xs px-lg py-sm rounded-full bg-matte-black text-acid-yellow border border-slate-mid/40 font-label text-label-md pill-interactive shrink-0"
                  >
                    <span className="material-symbols-outlined text-body-md">
                      casino
                    </span>
                    <span>สุ่มลาย</span>
                  </button>
                </div>
              </div>

              {/* Avatar Frame Ring Selector */}
              <div className="flex flex-col gap-md">
                <div>
                  <h3 className="font-title text-title-lg text-on-card-surface">
                    กรอบวงแหวนโปรไฟล์ (Avatar Frame)
                  </h3>
                  <p className="text-body-sm text-text-secondary">
                    กรอบที่เลือกจะไปแสดงบนมุมขวาบนของหน้า Quest Hub และเมนูโปรไฟล์ด้วย
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
                  {AVATAR_FRAMES.map((frame) => {
                    const selected = avatarFrame === frame.id;
                    return (
                      <button
                        key={frame.id}
                        type="button"
                        onClick={() => {
                          setAvatarFrame(frame.id);
                          reactMascot(
                            "happy",
                            `ติดตั้งกรอบ "${frame.label}" เรียบร้อย โดดเด่นมาก!`
                          );
                        }}
                        className={
                          selected
                            ? "p-lg rounded-xl bg-matte-black/75 border-2 border-acid-yellow text-left flex items-center gap-md bento-card-hover"
                            : "p-lg rounded-xl bg-canvas-bg border border-outline-subtle hover:border-slate-mid text-left flex items-center gap-md bento-card-hover"
                        }
                      >
                        <div
                          className={`w-12 h-12 rounded-full overflow-hidden bg-card-surface shrink-0 ${frame.ringClass}`}
                        >
                          <img
                            src={avatarUrl}
                            alt={frame.label}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-xs">
                            <span className="font-title text-title-md text-on-card-surface">
                              {frame.label}
                            </span>
                            {selected && (
                              <span className="material-symbols-outlined icon-filled text-acid-yellow text-title-md">
                                check_circle
                              </span>
                            )}
                          </div>
                          <p className="text-body-sm text-text-secondary mt-0.5 [text-wrap:pretty]">
                            {frame.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: BANNER THEME & TITLE BADGE */}
          {activeTab === "theme" && (
            <div className="flex flex-col gap-xl">
              {/* Card Banner Theme */}
              <div className="flex flex-col gap-md">
                <div>
                  <h3 className="font-title text-title-lg text-on-card-surface">
                    ธีมพื้นหลังการ์ด (Player Banner Theme)
                  </h3>
                  <p className="text-body-sm text-text-secondary">
                    เปลี่ยนบรรยากาศหัวการ์ดโปรไฟล์ตามสไตล์การติวสอบของคุณ
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
                  {BANNER_THEMES.map((theme) => {
                    const selected = bannerTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => {
                          setBannerTheme(theme.id);
                          reactMascot(
                            "happy",
                            `เปลี่ยนบรรยากาศการ์ดเป็นธีม "${theme.label}" แล้ว!`
                          );
                        }}
                        className={
                          selected
                            ? "rounded-xl overflow-hidden border-2 border-acid-yellow bg-canvas-bg text-left bento-card-hover"
                            : "rounded-xl overflow-hidden border border-outline-subtle hover:border-slate-mid bg-canvas-bg text-left bento-card-hover"
                        }
                      >
                        <div className="relative h-20 w-full overflow-hidden">
                          {theme.imageSrc && (
                            <img
                              src={theme.imageSrc}
                              alt={theme.label}
                              className="absolute inset-0 w-full h-full object-cover opacity-75"
                            />
                          )}
                          <div
                            className={`absolute inset-0 ${theme.gradientClass}`}
                          />
                          <div className="relative z-10 p-md flex items-center justify-between">
                            <span
                              className={`px-sm py-0.5 rounded-full border font-label text-label-sm ${theme.pillClass}`}
                            >
                              {theme.label}
                            </span>
                            {selected && (
                              <span className="w-6 h-6 rounded-full bg-acid-yellow text-on-acid-yellow flex items-center justify-center">
                                <span className="material-symbols-outlined icon-filled text-body-md">
                                  check
                                </span>
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="p-md">
                          <p className="text-body-sm text-text-secondary [text-wrap:pretty]">
                            {theme.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Player Title Badge */}
              <div className="flex flex-col gap-md">
                <div>
                  <h3 className="font-title text-title-lg text-on-card-surface">
                    ฉายาประจำตัวผู้เรียน (Title Badge)
                  </h3>
                  <p className="text-body-sm text-text-secondary">
                    เลือกฉายาที่บ่งบอกจุดแข็งหรือเป้าหมายที่คุณกำลังโฟกัส
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
                  {TITLE_BADGES.map((badge) => {
                    const selected = titleBadge === badge.id;
                    return (
                      <button
                        key={badge.id}
                        type="button"
                        onClick={() => {
                          setTitleBadge(badge.id);
                          reactMascot(
                            "happy",
                            `ติดฉายา "${badge.label}" หน้าการ์ดโปรไฟล์แล้ว เท่มาก!`
                          );
                        }}
                        className={
                          selected
                            ? "p-lg rounded-xl bg-matte-black/75 border-2 border-acid-yellow text-left flex items-start gap-md bento-card-hover"
                            : "p-lg rounded-xl bg-canvas-bg border border-outline-subtle hover:border-slate-mid text-left flex items-start gap-md bento-card-hover"
                        }
                      >
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${badge.pillClass}`}
                        >
                          <span className="material-symbols-outlined icon-filled text-title-md">
                            {badge.icon}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-xs">
                            <span className="font-title text-title-md text-on-card-surface">
                              {badge.label}
                            </span>
                            {selected && (
                              <span className="material-symbols-outlined icon-filled text-acid-yellow text-title-md">
                                check_circle
                              </span>
                            )}
                          </div>
                          <p className="text-body-sm text-text-secondary mt-0.5 [text-wrap:pretty]">
                            {badge.thaiHint}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: IDENTITY, BIO, TARGET TOEIC & MASCOT BUDDY */}
          {activeTab === "identity" && (
            <div className="flex flex-col gap-xl">
              {/* Display Name & Short Name */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-md">
                <label className="sm:col-span-7 flex flex-col gap-xs">
                  <span className="font-label text-label-md text-on-card-surface pl-md">
                    ชื่อที่ใช้แสดง (Display Name)
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={48}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Chen"
                    className="w-full rounded-full bg-canvas-bg border border-outline-subtle hover:border-slate-mid focus:border-acid-yellow focus:outline-none px-xl py-md text-body-md text-on-card-surface"
                  />
                </label>

                <label className="sm:col-span-5 flex flex-col gap-xs">
                  <span className="font-label text-label-md text-on-card-surface pl-md">
                    ชื่อย่อบนแถบเมนู (Short Tag)
                  </span>
                  <input
                    type="text"
                    maxLength={20}
                    value={shortName}
                    onChange={(e) => setShortName(e.target.value)}
                    placeholder="Alex"
                    className="w-full rounded-full bg-canvas-bg border border-outline-subtle hover:border-slate-mid focus:border-acid-yellow focus:outline-none px-xl py-md text-body-md text-on-card-surface"
                  />
                </label>
              </div>

              {/* Bio / Study Motto */}
              <div className="flex flex-col gap-xs">
                <div className="flex items-center justify-between px-md">
                  <label
                    htmlFor="profile-bio-input"
                    className="font-label text-label-md text-on-card-surface"
                  >
                    คำคม / เป้าหมายการเรียน (Study Motto)
                  </label>
                  <span className="text-label-sm text-text-secondary tabular-nums">
                    {bio.length}/140
                  </span>
                </div>
                <textarea
                  id="profile-bio-input"
                  rows={2}
                  maxLength={140}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="เขียนเป้าหมายคะแนนหรือคำคมปลุกไฟในการเรียน..."
                  className="w-full rounded-xl bg-canvas-bg border border-outline-subtle hover:border-slate-mid focus:border-acid-yellow focus:outline-none px-xl py-md text-body-md text-on-card-surface resize-none"
                />
                <div className="flex flex-wrap items-center gap-xs pt-xs">
                  {MOTTO_SUGGESTIONS.map((sample, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setBio(sample)}
                      className="px-md py-xs rounded-full bg-canvas-bg border border-outline-subtle hover:border-acid-yellow/50 text-label-sm text-text-secondary hover:text-on-card-surface transition-colors"
                    >
                      คำคม #{idx + 1}
                    </button>
                  ))}
                </div>
              </div>

              {/* Target TOEIC Score Selector */}
              <div className="p-lg rounded-xl bg-canvas-bg border border-outline-subtle/80 flex flex-col gap-md">
                <div className="flex items-center justify-between gap-md">
                  <div>
                    <h4 className="font-title text-title-md text-on-card-surface">
                      เป้าหมายคะแนน TOEIC (Target Score)
                    </h4>
                    <p className="text-body-sm text-text-secondary">
                      เชื่อมกับการคำนวณความก้าวหน้าในหน้า Analytics &amp; Sync โดยตรง
                    </p>
                  </div>
                  <div className="px-lg py-xs rounded-full bg-matte-black border border-acid-yellow/40 text-acid-yellow font-metric text-metric-md tabular-nums">
                    {targetToeic}
                  </div>
                </div>

                <input
                  type="range"
                  min={450}
                  max={990}
                  step={5}
                  value={targetToeic}
                  onChange={(e) => setTargetToeic(Number(e.target.value))}
                  aria-label="Target TOEIC Score"
                  className="w-full accent-[#FCE8B8] cursor-pointer"
                />

                <div className="flex flex-wrap items-center justify-between gap-sm">
                  <div className="flex flex-wrap items-center gap-xs">
                    {TARGET_PRESETS.map((score) => (
                      <button
                        key={score}
                        type="button"
                        onClick={() => setTargetToeic(score)}
                        className={
                          targetToeic === score
                            ? "px-md py-xs rounded-full bg-acid-yellow text-on-acid-yellow font-label text-label-md tabular-nums"
                            : "px-md py-xs rounded-full bg-card-surface border border-outline-subtle text-text-secondary hover:text-on-card-surface font-label text-label-md tabular-nums"
                        }
                      >
                        {score === 900 ? "900+" : score}
                      </button>
                    ))}
                  </div>
                  <span className="text-label-md text-text-secondary tabular-nums">
                    คะแนนคาดการณ์ปัจจุบัน:{" "}
                    <strong className="text-on-sync-green-tint">
                      {estimatedToeic}
                    </strong>{" "}
                    / 990
                  </span>
                </div>
              </div>

              {/* Mascot Companion Buddy Selector */}
              <div className="flex flex-col gap-md">
                <div>
                  <h4 className="font-title text-title-md text-on-card-surface">
                    คู่หูมาสคอตประจำโปรไฟล์ (Study Companion)
                  </h4>
                  <p className="text-body-sm text-text-secondary">
                    เลือกคู่หูที่จะคอยเชียร์และให้ทริคข้อสอบมุมขวาล่างของทุกหน้า
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-md">
                  {(
                    [
                      {
                        id: "duo",
                        name: "Barnaby & Sprout",
                        sub: "แท็กทีมคู่หูคูณสอง",
                        img: "/mascots/bear-happy.png",
                        secondImg: "/mascots/chibi-happy.png",
                      },
                      {
                        id: "bear",
                        name: "พี่หมี Barnaby",
                        sub: "ติวเตอร์สายวิเคราะห์",
                        img: "/mascots/bear-idle.png",
                      },
                      {
                        id: "chibi",
                        name: "น้อง Sprout",
                        sub: "บัดดี้สายเชียร์ไฟลุก",
                        img: "/mascots/chibi-idle.png",
                      },
                    ] as const
                  ).map((item) => {
                    const selected = mascotBuddy === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setMascotBuddy(item.id);
                          setCharacter(item.id);
                        }}
                        className={
                          selected
                            ? "p-md rounded-xl bg-matte-black/75 border-2 border-acid-yellow text-left flex flex-col gap-sm bento-card-hover"
                            : "p-md rounded-xl bg-canvas-bg border border-outline-subtle hover:border-slate-mid text-left flex flex-col gap-sm bento-card-hover"
                        }
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center -space-x-2">
                            <img
                              src={item.img}
                              alt={item.name}
                              className="w-11 h-11 object-contain"
                            />
                            {"secondImg" in item && item.secondImg && (
                              <img
                                src={item.secondImg}
                                alt="Sprout"
                                className="w-10 h-10 object-contain"
                              />
                            )}
                          </div>
                          {selected && (
                            <span className="material-symbols-outlined icon-filled text-acid-yellow text-title-md">
                              check_circle
                            </span>
                          )}
                        </div>
                        <div>
                          <p className="font-title text-label-lg text-on-card-surface">
                            {item.name}
                          </p>
                          <p className="text-label-sm text-text-secondary">
                            {item.sub}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Bottom Studio Action Footer */}
          <div className="pt-md border-t border-outline-subtle/70 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-md">
            <div className="flex items-center gap-sm text-body-sm text-text-secondary">
              <span className="material-symbols-outlined text-acid-yellow text-title-md">
                sync_saved_locally
              </span>
              <span>
                {isDirty
                  ? "มีการปรับแต่งใหม่ที่ยังไม่ได้บันทึก"
                  : "โปรไฟล์ของคุณซิงก์เป็นเวอร์ชันล่าสุดแล้ว"}
              </span>
            </div>

            <div className="flex items-center justify-end gap-sm">
              <button
                type="submit"
                disabled={saving || !isDirty}
                className={
                  isDirty
                    ? "w-full sm:w-auto inline-flex items-center justify-center gap-sm px-2xl py-md rounded-full bg-gradient-to-r from-berry via-berry-soft to-slate-deep text-on-berry border border-acid-yellow/35 shadow-[0_8px_24px_rgba(150,41,28,0.42)] font-label text-label-lg pill-interactive disabled:opacity-50"
                    : "w-full sm:w-auto inline-flex items-center justify-center gap-sm px-2xl py-md rounded-full bg-canvas-bg text-text-secondary border border-outline-subtle font-label text-label-lg cursor-default opacity-80"
                }
              >
                <span className="material-symbols-outlined text-title-md">
                  {saving ? "sync" : "check"}
                </span>
                <span>
                  {saving ? "กำลังซิงก์โปรไฟล์..." : "บันทึกการตกแต่งโปรไฟล์"}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
