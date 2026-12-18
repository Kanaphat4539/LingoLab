"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSync } from "@/context/SyncContext";
import { useMascot } from "@/context/MascotContext";
import { FloatingMascotDock } from "@/components/MascotCompanion";
import {
  getFrameMeta,
  getTitleBadgeMeta,
  resolveUserAvatar,
} from "@/lib/profile";

const NAV_ITEMS = [
  {
    href: "/home",
    label: "Quest Hub",
    icon: "home",
    hoverSpeech: "กลับศูนย์บัญชาการ Quest Hub ไปเลือกด่านฝึกภาษากัน!",
  },
  {
    href: "/dashboard",
    label: "Analytics & Sync",
    icon: "bar_chart",
    hoverSpeech: "เช็กเวลาเรียนซิงก์ข้ามอุปกรณ์ และดูคะแนน TOEIC คาดการณ์กัน!",
  },
  {
    href: "/arena",
    label: "Practice Arena",
    icon: "sports_esports",
    hoverSpeech: "เข้าสู่สนามสอบ Arena! เก็บ Combo ล่า XP คูณสองกันเลย!",
  },
  {
    href: "/result",
    label: "Mistake Review",
    icon: "fact_check",
    hoverSpeech: "ทบทวนข้อที่พลาด เพื่อจำกฎ Grammar & Listening ให้แม่นเป๊ะ!",
  },
  {
    href: "/profile",
    label: "Profile Studio",
    icon: "person",
    hoverSpeech: "แต่งการ์ดโปรไฟล์ เลือกกรอบอวาตาร์ ฉายา และเป้าหมายคะแนนสอบ!",
  },
];

export function AppShell({
  children,
  hideMobileNav = false,
  skillContext = "all",
}: {
  children: React.ReactNode;
  hideMobileNav?: boolean;
  skillContext?: string;
}) {
  const pathname = usePathname();
  const { user, logout, dbMode, wsConnected } = useSync();
  const { character, setShowSheetModal, reactMascot } = useMascot();
  const [showSettings, setShowSettings] = useState(false);
  const desktopSettingsRef = useRef<HTMLDivElement | null>(null);
  const mobileSettingsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setShowSettings(false);
  }, [pathname]);

  useEffect(() => {
    if (!showSettings) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        desktopSettingsRef.current?.contains(target) ||
        mobileSettingsRef.current?.contains(target)
      ) {
        return;
      }
      setShowSettings(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowSettings(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showSettings]);

  const handleSignOut = () => {
    setShowSettings(false);
    logout();
  };

  const frameMeta = getFrameMeta(user?.avatar_frame);
  const badgeMeta = getTitleBadgeMeta(user?.title_badge);

  const settingsMenuContent = (
    <>
      <div className="flex items-center gap-sm">
        <img
          src={resolveUserAvatar(user?.avatar_url)}
          alt={user?.display_name || "LingoLab Learner"}
          className={`w-11 h-11 rounded-full object-cover bg-canvas-bg shrink-0 ${frameMeta.compactRingClass}`}
        />
        <div className="flex flex-col gap-0.5 min-w-0">
          <p className="font-title text-label-lg text-on-card-surface truncate">
            {user?.display_name || "LingoLab Learner"}
          </p>
          <p className="text-label-sm text-acid-yellow font-label truncate">
            {badgeMeta.label}
          </p>
          <p className="text-label-sm text-text-secondary truncate">
            {user?.email}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between text-label-md px-md py-xs rounded-full bg-canvas-bg">
        <span className="text-text-secondary">Realtime WS</span>
        <span
          className={
            wsConnected
              ? "text-on-sync-green-tint font-label"
              : "text-text-secondary"
          }
        >
          {wsConnected ? "Connected" : "Polling"}
        </span>
      </div>
      <div className="flex items-center justify-between text-label-md px-md py-xs rounded-full bg-canvas-bg">
        <span className="text-text-secondary">Database</span>
        <span className="font-label text-on-card-surface">
          {dbMode === "mongodb" ? "MongoDB" : "Local Store"}
        </span>
      </div>
      <Link
        href="/profile"
        onClick={() => setShowSettings(false)}
        className="w-full py-sm px-lg rounded-full bg-matte-black border border-slate-mid/50 text-on-matte-black font-label text-label-md pill-interactive hover:border-acid-yellow/50 flex items-center justify-center gap-xs"
      >
        <span className="material-symbols-outlined text-body-md text-acid-yellow">
          person_edit
        </span>
        <span>ตกแต่งโปรไฟล์</span>
      </Link>
      <button
        type="button"
        onClick={() => {
          setShowSettings(false);
          setShowSheetModal(true);
        }}
        className="w-full py-sm px-lg rounded-full bg-canvas-bg border border-outline-subtle text-acid-yellow font-label text-label-md pill-interactive hover:border-acid-yellow/50"
      >
        เปลี่ยนคู่หูมาสคอต
      </button>
      <button
        type="button"
        onClick={handleSignOut}
        className="w-full py-sm px-lg rounded-full bg-berry text-on-berry font-label text-label-md pill-interactive hover:bg-berry-soft"
      >
        Sign Out
      </button>
    </>
  );

  return (
    <div className="min-h-screen w-full px-lg pt-lg pb-4xl lg:p-2xl flex flex-col lg:flex-row gap-lg lg:gap-xl max-w-[1440px] mx-auto">
      {/* Desktop Slim Left Icon-Only Sidebar (76px) */}
      <aside className="hidden lg:flex w-[76px] shrink-0 bg-card-surface border border-outline-subtle/70 rounded-2xl py-2xl flex-col items-center justify-between shadow-[0_12px_32px_rgba(0,0,0,0.28)] min-h-[820px] sticky top-2xl self-start z-[45]">
        <Link
          href="/home"
          aria-label="LingoLab Home"
          title="LingoLab"
          onMouseEnter={() =>
            reactMascot("happy", "LingoLab พร้อมลุย! วันนี้ตั้งเป้าเก็บกี่ XP ดีนะ?")
          }
          className="w-11 h-11 rounded-full bg-matte-black text-acid-yellow flex items-center justify-center pill-interactive hover:shadow-[0_0_20px_rgba(252,232,184,0.3)]"
        >
          <span className="material-symbols-outlined icon-filled text-title-lg">
            bolt
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="flex flex-col items-center gap-lg"
        >
          {NAV_ITEMS.map((item) => {
            const active = pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                title={item.label}
                aria-current={active ? "page" : undefined}
                onMouseEnter={() =>
                  !active && reactMascot("idle", item.hoverSpeech)
                }
                className={
                  active
                    ? "w-11 h-11 rounded-full bg-berry text-on-berry flex items-center justify-center shadow-[0_6px_18px_rgba(150,41,28,0.48)] pill-interactive"
                    : "w-11 h-11 rounded-full text-text-secondary hover:bg-canvas-bg hover:text-on-card-surface flex items-center justify-center pill-interactive"
                }
              >
                <span
                  className={`material-symbols-outlined text-title-lg ${
                    active ? "icon-filled" : ""
                  }`}
                >
                  {item.icon}
                </span>
              </Link>
            );
          })}
        </nav>

        <div
          ref={desktopSettingsRef}
          className="flex flex-col items-center gap-md relative"
        >
          {/* Mascot Companion Picker Quick Button */}
          <button
            type="button"
            onClick={() => setShowSheetModal(true)}
            aria-label="Choose Mascot Companion"
            title="เลือกคู่หูมาสคอต & ดูใบโมเดล"
            className="w-11 h-11 rounded-full bg-canvas-bg border border-outline-subtle hover:border-acid-yellow p-1 flex items-center justify-center pill-interactive group"
          >
            <img
              src={
                character === "chibi"
                  ? "/mascots/chibi-idle.png"
                  : "/mascots/bear-idle.png"
              }
              alt="Mascot Companion"
              className="w-full h-full object-contain group-hover:animate-mascot-wiggle"
            />
          </button>

          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            aria-label="Account settings"
            aria-expanded={showSettings}
            title="Account & Sync Status"
            className={
              showSettings
                ? "w-11 h-11 rounded-full bg-canvas-bg border border-outline-subtle text-acid-yellow flex items-center justify-center pill-interactive"
                : "w-11 h-11 rounded-full text-text-secondary hover:bg-canvas-bg hover:text-on-card-surface flex items-center justify-center pill-interactive"
            }
          >
            <span
              className={`material-symbols-outlined text-title-lg ${
                showSettings ? "icon-filled" : ""
              }`}
            >
              settings
            </span>
          </button>

          {showSettings && (
            <div
              role="dialog"
              aria-label="Account settings"
              className="absolute left-[calc(100%+24px)] bottom-0 z-50 w-64 bg-card-surface border border-slate-mid/50 rounded-xl p-lg shadow-[0_20px_48px_rgba(0,0,0,0.68)] flex flex-col gap-md animate-bubble-pop"
            >
              {settingsMenuContent}
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-0 flex-1 flex flex-col gap-lg lg:gap-xl min-w-0">
        {children}
      </div>

      {/* Interactive Floating Mascot Study Companion */}
      <FloatingMascotDock skillContext={skillContext} />

      {/* Mobile Floating Bottom Pill Navigation Bar */}
      {!hideMobileNav && (
        <nav
          aria-label="Mobile navigation"
          className={`lg:hidden fixed bottom-lg left-lg right-lg ${
            showSettings ? "z-[45]" : "z-30"
          } bg-card-surface/95 backdrop-blur-md rounded-full px-md py-sm shadow-[0_16px_36px_rgba(0,0,0,0.45)] border border-outline-subtle flex items-center justify-between max-w-[366px] mx-auto`}
        >
          {NAV_ITEMS.map((item) => {
            const active = pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={
                  active
                    ? "w-11 h-11 rounded-full bg-berry text-on-berry flex items-center justify-center shadow-[0_4px_14px_rgba(150,41,28,0.5)]"
                    : "w-11 h-11 rounded-full text-text-secondary hover:text-on-card-surface flex items-center justify-center"
                }
              >
                <span
                  className={`material-symbols-outlined text-title-lg ${
                    active ? "icon-filled" : ""
                  }`}
                >
                  {item.icon}
                </span>
              </Link>
            );
          })}

          <div ref={mobileSettingsRef} className="relative flex items-center">
            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              aria-label="Account settings"
              aria-expanded={showSettings}
              className={
                showSettings
                  ? "w-11 h-11 rounded-full bg-canvas-bg border border-outline-subtle text-acid-yellow flex items-center justify-center"
                  : "w-11 h-11 rounded-full text-text-secondary hover:text-on-card-surface flex items-center justify-center"
              }
            >
              <span
                className={`material-symbols-outlined text-title-lg ${
                  showSettings ? "icon-filled" : ""
                }`}
              >
                settings
              </span>
            </button>

            {showSettings && (
              <div
                role="dialog"
                aria-label="Account settings"
                className="absolute bottom-[calc(100%+16px)] right-0 z-50 w-64 bg-card-surface border border-slate-mid/50 rounded-xl p-lg shadow-[0_20px_48px_rgba(0,0,0,0.68)] flex flex-col gap-md animate-bubble-pop"
              >
                {settingsMenuContent}
              </div>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
