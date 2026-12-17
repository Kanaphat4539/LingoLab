"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSync } from "@/context/SyncContext";

const NAV_ITEMS = [
  { href: "/home", label: "Quest Hub", icon: "home" },
  { href: "/dashboard", label: "Analytics & Sync", icon: "bar_chart" },
  { href: "/arena", label: "Practice Arena", icon: "sports_esports" },
  { href: "/result", label: "Mistake Review", icon: "fact_check" },
];

export function AppShell({
  children,
  hideMobileNav = false,
}: {
  children: React.ReactNode;
  hideMobileNav?: boolean;
}) {
  const pathname = usePathname();
  const { user, logout, dbMode, wsConnected } = useSync();
  const [showSettings, setShowSettings] = useState(false);

  return (
    <div className="min-h-screen w-full px-lg pt-lg pb-4xl lg:p-2xl flex flex-col lg:flex-row gap-lg lg:gap-xl max-w-[1440px] mx-auto">
      {/* Desktop Slim Left Icon-Only Sidebar (76px) */}
      <aside className="hidden lg:flex w-[76px] shrink-0 bg-card-surface rounded-2xl py-2xl flex-col items-center justify-between shadow-[0_8px_24px_rgba(20,21,23,0.04)] min-h-[820px] sticky top-2xl self-start">
        <Link
          href="/home"
          aria-label="LingoLab Home"
          title="LingoLab"
          className="w-11 h-11 rounded-full bg-matte-black text-acid-yellow flex items-center justify-center hover:scale-105 transition-transform duration-state-change"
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
                className={
                  active
                    ? "w-11 h-11 rounded-full bg-acid-yellow text-on-acid-yellow flex items-center justify-center transition-colors duration-state-change"
                    : "w-11 h-11 rounded-full text-text-secondary hover:bg-canvas-bg hover:text-on-card-surface flex items-center justify-center transition-colors duration-state-change"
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

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            aria-label="Account settings"
            title="Account & Sync Status"
            className="w-11 h-11 rounded-full text-text-secondary hover:bg-canvas-bg hover:text-on-card-surface flex items-center justify-center transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-title-lg">
              settings
            </span>
          </button>

          {showSettings && (
            <div className="absolute left-16 bottom-0 z-40 w-64 bg-card-surface border border-outline-subtle rounded-xl p-lg shadow-[0_12px_32px_rgba(20,21,23,0.12)] flex flex-col gap-md">
              <div className="flex flex-col gap-xs">
                <p className="font-title text-label-lg text-on-card-surface">
                  {user?.display_name || "LingoLab Learner"}
                </p>
                <p className="text-label-md text-text-secondary truncate">
                  {user?.email}
                </p>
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
              <button
                type="button"
                onClick={logout}
                className="w-full py-sm px-lg rounded-full bg-matte-black text-on-matte-black font-label text-label-md hover:opacity-90 transition-opacity duration-state-change"
              >
                Sign Out
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col gap-lg lg:gap-xl min-w-0">
        {children}
      </div>

      {/* Mobile Floating Bottom Pill Navigation Bar */}
      {!hideMobileNav && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-lg left-lg right-lg z-30 bg-card-surface/95 backdrop-blur-md rounded-full px-xl py-sm shadow-[0_12px_32px_rgba(20,21,23,0.12)] border border-outline-subtle flex items-center justify-between max-w-[358px] mx-auto"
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
                    ? "w-11 h-11 rounded-full bg-acid-yellow text-on-acid-yellow flex items-center justify-center"
                    : "w-11 h-11 rounded-full text-text-secondary flex items-center justify-center"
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
      )}
    </div>
  );
}
