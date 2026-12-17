"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { useSync } from "@/context/SyncContext";
import { apiFetch } from "@/lib/api";
import { formatSessionDelta } from "@/lib/format";

interface ReviewItem {
  question_id: string;
  prompt: string;
  skill: string;
  sub_category: string;
  selected_choice: string;
  selected_text: string;
  correct_choice: string;
  correct_text: string;
  is_correct: boolean;
  xp_awarded: number;
  explanation: string;
}

interface SessionResultPayload {
  session_id: string;
  title: string;
  mode: string;
  device_type: string;
  duration_sec: number;
  accuracy: number;
  xp_earned: number;
  max_combo: number;
  total_answered: number;
  incorrect_count: number;
  items: ReviewItem[];
}

function ResultContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const { loadingAuth } = useSync();

  const [result, setResult] = useState<SessionResultPayload | null>(null);
  const [filterMode, setFilterMode] = useState<"incorrect" | "all">("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!loadingAuth && !window.localStorage.getItem("lingolab_token")) {
      router.replace("/login");
      return;
    }

    const query = sessionId
      ? `?session_id=${encodeURIComponent(sessionId)}`
      : "";
    apiFetch<{ result: SessionResultPayload | null }>(
      `/api/sessions/result${query}`
    )
      .then((res) => {
        setResult(res.result);
      })
      .catch(() => {
        if (!window.localStorage.getItem("lingolab_token")) {
          router.replace("/login");
        }
      })
      .finally(() => setLoading(false));
  }, [loadingAuth, router, sessionId]);

  const displayedItems = useMemo(() => {
    const items = result?.items ?? [];
    // Put incorrect items at top so mistakes stand out immediately
    const sorted = [...items].sort(
      (a, b) => Number(a.is_correct) - Number(b.is_correct)
    );
    if (filterMode === "incorrect") {
      return sorted.filter((i) => !i.is_correct);
    }
    return sorted;
  }, [filterMode, result?.items]);

  const starCount =
    (result?.accuracy ?? 90) >= 85
      ? 3
      : (result?.accuracy ?? 90) >= 60
      ? 2
      : 1;

  return (
    <AppShell>
      <div className="flex flex-col gap-lg lg:gap-xl max-w-5xl w-full mx-auto">
        {/* Top Celebratory Yellow Gradient Card */}
        <section className="bg-gradient-to-br from-acid-yellow-soft to-acid-yellow text-on-acid-yellow rounded-2xl p-xl lg:p-3xl shadow-[0_8px_24px_rgba(20,21,23,0.04)] flex flex-col gap-lg lg:gap-2xl">
          <div className="flex flex-wrap items-start lg:items-center justify-between gap-md lg:gap-lg">
            <div className="flex flex-col gap-sm">
              <div className="flex items-center gap-xs">
                {[1, 2, 3].map((idx) => (
                  <span
                    key={idx}
                    className={`w-8 h-8 lg:w-9 lg:h-9 rounded-full flex items-center justify-center ${
                      idx <= starCount
                        ? "bg-matte-black text-acid-yellow"
                        : "bg-matte-black/15 text-on-acid-yellow/40"
                    }`}
                  >
                    <span className="material-symbols-outlined icon-filled text-title-md lg:text-title-lg">
                      star
                    </span>
                  </span>
                ))}
              </div>
              <h1 className="font-headline text-display-lg-mobile lg:text-display-lg">
                Quest Cleared!
              </h1>
              <p className="text-body-sm lg:text-body-md text-on-acid-yellow">
                {result?.title ?? "Arena 01: TOEIC Listening & Grammar Sprint"}
              </p>
            </div>

            <span
              role="status"
              className="inline-flex items-center gap-xs lg:gap-sm px-md lg:px-xl py-xs lg:py-md rounded-full bg-matte-black text-on-matte-black font-label text-label-md lg:text-label-lg tabular-nums"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-sync-green" />
              <span>
                {formatSessionDelta(result?.duration_sec ?? 318)} Synced to
                Profile
              </span>
            </span>
          </div>

          {/* 3 White Mini-Cards */}
          <div className="grid grid-cols-3 gap-sm lg:gap-lg">
            <div className="bg-card-surface text-on-card-surface rounded-xl p-md lg:p-xl flex items-center justify-between">
              <div>
                <p className="font-label text-label-md text-text-secondary">
                  Accuracy
                </p>
                <p className="font-metric text-metric-md lg:text-metric-lg tabular-nums mt-xs">
                  {result?.accuracy ?? 90}%
                </p>
              </div>
              <span className="hidden sm:inline material-symbols-outlined icon-filled text-headline-md text-sync-green">
                verified
              </span>
            </div>

            <div className="bg-card-surface text-on-card-surface rounded-xl p-md lg:p-xl flex items-center justify-between">
              <div>
                <p className="font-label text-label-md text-text-secondary">
                  XP Earned
                </p>
                <p className="font-metric text-metric-md lg:text-metric-lg tabular-nums mt-xs">
                  +{result?.xp_earned ?? 180}
                </p>
              </div>
              <span className="hidden sm:inline material-symbols-outlined icon-filled text-headline-md text-on-acid-yellow">
                bolt
              </span>
            </div>

            <div className="bg-card-surface text-on-card-surface rounded-xl p-md lg:p-xl flex items-center justify-between">
              <div>
                <p className="font-label text-label-md text-text-secondary">
                  Max Combo
                </p>
                <p className="font-metric text-metric-md lg:text-metric-lg tabular-nums mt-xs">
                  {result?.max_combo ?? 5}x
                </p>
              </div>
              <span className="hidden sm:inline material-symbols-outlined icon-filled text-headline-md text-error-red">
                local_fire_department
              </span>
            </div>
          </div>
        </section>

        {/* Mistake Review White Card */}
        <section className="bg-card-surface text-on-card-surface rounded-2xl p-xl lg:p-2xl shadow-[0_8px_24px_rgba(20,21,23,0.04)] flex flex-col gap-md lg:gap-xl">
          <div className="flex flex-wrap items-center justify-between gap-md">
            <div>
              <h2 className="font-headline text-title-lg lg:text-headline-md">
                Mistake Review
              </h2>
              <p className="text-body-sm text-text-secondary">
                Inspect your answers and lock in grammar &amp; listening rules
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filter review items"
              className="flex items-center gap-xs lg:gap-sm"
            >
              <button
                type="button"
                role="tab"
                aria-selected={filterMode === "all"}
                onClick={() => setFilterMode("all")}
                className={
                  filterMode === "all"
                    ? "px-lg py-xs rounded-full bg-matte-black text-on-matte-black font-label text-label-md"
                    : "px-lg py-xs rounded-full bg-card-surface border border-outline-subtle text-text-secondary font-label text-label-md"
                }
              >
                All ({result?.total_answered ?? 0})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filterMode === "incorrect"}
                onClick={() => setFilterMode("incorrect")}
                className={
                  filterMode === "incorrect"
                    ? "px-lg py-xs rounded-full bg-matte-black text-on-matte-black font-label text-label-md"
                    : "px-lg py-xs rounded-full bg-card-surface border border-outline-subtle text-text-secondary font-label text-label-md"
                }
              >
                Incorrect ({result?.incorrect_count ?? 0})
              </button>
            </div>
          </div>

          {loading ? (
            <p className="text-body-md text-text-secondary py-lg">
              Loading mistake breakdown...
            </p>
          ) : displayedItems.length === 0 ? (
            <div className="rounded-xl bg-sync-green-tint text-on-sync-green-tint p-xl flex items-center gap-md">
              <span className="material-symbols-outlined icon-filled text-headline-md">
                verified
              </span>
              <div>
                <p className="font-title text-title-md">
                  Zero Mistakes — Flawless Run!
                </p>
                <p className="text-body-sm">
                  You answered every question in this quest accurately.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-md">
              {displayedItems.map((item, idx) =>
                !item.is_correct ? (
                  <article
                    key={`${item.question_id}_${idx}`}
                    className="rounded-xl border border-outline-subtle p-lg lg:p-xl flex flex-col gap-sm lg:gap-md"
                  >
                    <div className="flex items-start justify-between gap-md">
                      <span className="font-title text-body-sm lg:text-title-md">
                        {item.prompt}
                      </span>
                      <span className="px-md py-xs rounded-full bg-error-tint text-on-error-tint font-label text-label-md shrink-0">
                        Incorrect
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-xs lg:gap-md">
                      <span className="px-md py-xs rounded-full bg-error-tint text-on-error-tint font-label text-label-md">
                        Your answer: {item.selected_choice}.{" "}
                        {item.selected_text}
                      </span>
                      <span className="px-md py-xs rounded-full bg-acid-yellow text-on-acid-yellow font-label text-label-md">
                        Correct: {item.correct_choice}. {item.correct_text}
                      </span>
                    </div>
                    <p className="text-body-sm text-text-secondary">
                      {item.explanation}
                    </p>
                  </article>
                ) : (
                  <article
                    key={`${item.question_id}_${idx}`}
                    className="rounded-xl bg-canvas-bg p-lg lg:p-xl flex items-center justify-between gap-md"
                  >
                    <div className="flex flex-col gap-xs">
                      <span className="font-title text-body-sm lg:text-title-md">
                        {item.prompt}
                      </span>
                      <span className="text-body-sm text-text-secondary">
                        Answer: {item.correct_choice}. {item.correct_text}
                      </span>
                    </div>
                    <span className="px-md py-xs rounded-full bg-acid-yellow text-on-acid-yellow font-label text-label-md shrink-0 tabular-nums">
                      +{item.xp_awarded || 30} XP
                    </span>
                  </article>
                )
              )}
            </div>
          )}
        </section>

        {/* Bottom Actions */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-sm lg:gap-md">
          <Link
            href="/dashboard"
            className="px-2xl py-md rounded-full bg-card-surface text-on-card-surface border border-outline-subtle font-label text-label-lg hover:bg-neutral-subtle transition-colors duration-state-change text-center"
          >
            Back to Dashboard
          </Link>
          <Link
            href="/arena?new=1"
            className="inline-flex items-center justify-center gap-sm px-2xl py-md rounded-full bg-matte-black text-on-matte-black font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change"
          >
            <span>Next Quest</span>
            <span className="material-symbols-outlined text-title-md">
              arrow_forward
            </span>
          </Link>
        </div>
      </div>
    </AppShell>
  );
}

export default function ResultPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-canvas-bg">
          <span className="font-label text-label-lg">Loading Summary...</span>
        </div>
      }
    >
      <ResultContent />
    </Suspense>
  );
}
