"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { useSync } from "@/context/SyncContext";
import { useMascot } from "@/context/MascotContext";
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
  const { reactMascot, triggerCheer } = useMascot();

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
        if (res.result) {
          reactMascot(
            res.result.accuracy >= 70 ? "happy" : "encourage",
            res.result.accuracy >= 85
              ? `สุดยอดดด! เคลียร์ด่านด้วยความแม่นยำ ${res.result.accuracy}% รับ +${res.result.xp_earned} XP เต็มๆ!`
              : `เก่งมากที่ลุยจนจบด่าน! ได้ +${res.result.xp_earned} XP ลองชี้ดูข้อที่พลาดด้านล่างเพื่อเก็บกฎสำคัญกันนะ`,
            { subLabel: "Quest Summary", burst: true }
          );
        }
      })
      .catch(() => {
        if (!window.localStorage.getItem("lingolab_token")) {
          router.replace("/login");
        }
      })
      .finally(() => setLoading(false));
  }, [loadingAuth, reactMascot, router, sessionId]);

  const displayedItems = useMemo(() => {
    const items = result?.items ?? [];
    const sorted = [...items].sort(
      (a, b) => Number(a.is_correct) - Number(b.is_correct)
    );
    if (filterMode === "incorrect") {
      return sorted.filter((i) => !i.is_correct);
    }
    return sorted;
  }, [filterMode, result?.items]);

  const accuracy = result?.accuracy ?? 90;
  const starCount = accuracy >= 85 ? 3 : accuracy >= 60 ? 2 : 1;

  return (
    <AppShell>
      <div className="flex flex-col gap-lg lg:gap-xl max-w-5xl w-full mx-auto">
        {/* Top Celebratory Warm Cream-Gold Gradient Card + Duo Mascot Celebration */}
        <section className="bg-gradient-to-br from-acid-yellow-soft to-acid-yellow text-on-acid-yellow rounded-2xl p-xl lg:p-3xl shadow-[0_14px_36px_rgba(0,0,0,0.3)] relative overflow-hidden flex flex-col gap-lg lg:gap-2xl sheen-hover">
          <img
            src="/images/winter-hero.png"
            alt="Snowy mountain sunrise backdrop"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-20 pointer-events-none"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-acid-yellow-soft/90 via-acid-yellow/85 to-acid-yellow/75 pointer-events-none" />

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-md lg:gap-lg">
            <div className="flex flex-col gap-sm">
              <div className="flex items-center gap-xs">
                {[1, 2, 3].map((idx) => (
                  <span
                    key={idx}
                    className={`w-8 h-8 lg:w-9 lg:h-9 rounded-full flex items-center justify-center pill-interactive ${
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
              <p className="text-body-sm lg:text-body-md text-on-acid-yellow/85">
                {result?.title ?? "Arena 01: TOEIC Listening & Grammar Sprint"}
              </p>
            </div>

            {/* Celebratory Duo Mascot Pair + Synced Badge */}
            <div className="flex items-center gap-md">
              <button
                type="button"
                onClick={triggerCheer}
                title="คลิกฉลองกับคู่หู Barnaby & Sprout!"
                className="flex items-end -space-x-4 mascot-stage focus:outline-none"
              >
                <img
                  src={
                    accuracy >= 60
                      ? "/mascots/bear-happy.png"
                      : "/mascots/bear-encourage.png"
                  }
                  alt="Bear Mascot Celebrating"
                  className="w-20 h-20 lg:w-24 lg:h-24 object-contain animate-mascot-cheer"
                />
                <img
                  src="/mascots/chibi-happy.png"
                  alt="Chibi Mascot Celebrating"
                  className="w-16 h-16 lg:w-20 lg:h-20 object-contain animate-mascot-float"
                />
              </button>

              <span
                role="status"
                className="inline-flex items-center gap-xs lg:gap-sm px-md lg:px-xl py-xs lg:py-md rounded-full bg-matte-black text-on-matte-black font-label text-label-md lg:text-label-lg tabular-nums shadow-[0_8px_20px_rgba(24,79,97,0.35)]"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-sync-green animate-pulse" />
                <span>
                  {formatSessionDelta(result?.duration_sec ?? 318)} Synced to
                  Profile
                </span>
              </span>
            </div>
          </div>

          {/* 3 Dark-Slate Mini-Cards */}
          <div className="relative z-10 grid grid-cols-3 gap-sm lg:gap-lg">
            <div
              onMouseEnter={() =>
                reactMascot(
                  "happy",
                  `ความแม่นยำรอบนี้ ${accuracy}%! ยิ่งทำสม่ำเสมอ คะแนน TOEIC คาดการณ์ยิ่งขยับขึ้นไว!`
                )
              }
              className="bg-card-surface text-on-card-surface rounded-xl p-md lg:p-xl flex items-center justify-between bento-card-hover"
            >
              <div>
                <p className="font-label text-label-md text-text-secondary">
                  Accuracy
                </p>
                <p className="font-metric text-metric-md lg:text-metric-lg tabular-nums mt-xs">
                  {accuracy}%
                </p>
              </div>
              <span className="hidden sm:inline material-symbols-outlined icon-filled text-headline-md text-sync-green">
                verified
              </span>
            </div>

            <div
              onMouseEnter={() =>
                reactMascot(
                  "happy",
                  `รับเพิ่ม +${
                    result?.xp_earned ?? 180
                  } XP ซิงก์เข้าโปรไฟล์หลักทั้งบนคอมและมือถือเรียบร้อย!`
                )
              }
              className="bg-card-surface text-on-card-surface rounded-xl p-md lg:p-xl flex items-center justify-between bento-card-hover"
            >
              <div>
                <p className="font-label text-label-md text-text-secondary">
                  XP Earned
                </p>
                <p className="font-metric text-metric-md lg:text-metric-lg tabular-nums mt-xs">
                  +{result?.xp_earned ?? 180}
                </p>
              </div>
              <span className="hidden sm:inline material-symbols-outlined icon-filled text-headline-md text-acid-yellow">
                bolt
              </span>
            </div>

            <div
              onMouseEnter={() =>
                reactMascot(
                  "encourage",
                  `คอมโบสูงสุด ${
                    result?.max_combo ?? 5
                  }x! รอบหน้ามาทำสถิติใหม่ไปด้วยกันนะ!`
                )
              }
              className="bg-card-surface text-on-card-surface rounded-xl p-md lg:p-xl flex items-center justify-between bento-card-hover"
            >
              <div>
                <p className="font-label text-label-md text-text-secondary">
                  Max Combo
                </p>
                <p className="font-metric text-metric-md lg:text-metric-lg tabular-nums mt-xs">
                  {result?.max_combo ?? 5}x
                </p>
              </div>
              <span className="hidden sm:inline material-symbols-outlined icon-filled text-headline-md text-berry-soft">
                local_fire_department
              </span>
            </div>
          </div>
        </section>

        {/* Mistake Review Dark Slate Card */}
        <section className="bg-card-surface border border-outline-subtle/70 text-on-card-surface rounded-2xl p-xl lg:p-2xl shadow-[0_12px_32px_rgba(0,0,0,0.28)] flex flex-col gap-md lg:gap-xl">
          <div className="flex flex-wrap items-center justify-between gap-md">
            <div className="flex items-center gap-md">
              <img
                src="/mascots/bear-thinking.png"
                alt="Professor Barnaby Tutor"
                className="w-12 h-12 lg:w-14 lg:h-14 object-contain shrink-0 animate-mascot-float"
              />
              <div>
                <h2 className="font-headline text-title-lg lg:text-headline-md">
                  Mistake Review with พี่หมี Barnaby
                </h2>
                <p className="text-body-sm text-text-secondary">
                  ชี้เมาส์ที่แต่ละข้อเพื่อให้พี่หมีสรุปกฎ Grammar &amp; Listening ให้จำขึ้นใจ
                </p>
              </div>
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
                    ? "px-lg py-xs rounded-full bg-matte-black text-on-matte-black border border-acid-yellow/40 font-label text-label-md pill-interactive"
                    : "px-lg py-xs rounded-full bg-card-surface border border-outline-subtle text-text-secondary hover:text-on-card-surface font-label text-label-md pill-interactive"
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
                    ? "px-lg py-xs rounded-full bg-berry text-on-berry border border-acid-yellow/40 font-label text-label-md pill-interactive"
                    : "px-lg py-xs rounded-full bg-card-surface border border-outline-subtle text-text-secondary hover:text-on-card-surface font-label text-label-md pill-interactive"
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
            <div className="rounded-xl bg-sync-green-tint border border-sync-green/40 text-on-sync-green-tint p-xl flex items-center gap-md">
              <img
                src="/mascots/chibi-happy.png"
                alt="Flawless Run Mascot"
                className="w-16 h-16 object-contain animate-mascot-cheer"
              />
              <div>
                <p className="font-title text-title-md">
                  Zero Mistakes — Flawless Run!
                </p>
                <p className="text-body-sm">
                  สุดยอดไปเลย! ตอบถูกครบทุกข้อแบบไร้ที่ติ คู่หูภูมิใจสุดๆ!
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-md">
              {displayedItems.map((item, idx) =>
                !item.is_correct ? (
                  <article
                    key={`${item.question_id}_${idx}`}
                    onMouseEnter={() =>
                      reactMascot("thinking", item.explanation, {
                        subLabel: "Grammar & Exam Rule",
                      })
                    }
                    className="rounded-xl border border-berry/60 bg-error-tint/20 hover:border-acid-yellow/60 p-lg lg:p-xl flex flex-col gap-sm lg:gap-md bento-card-hover"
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
                    onMouseEnter={() =>
                      reactMascot(
                        "happy",
                        `ข้อนี้ตอบถูกเป๊ะ! (+${item.xp_awarded || 30} XP) — ${
                          item.explanation
                        }`
                      )
                    }
                    className="rounded-xl bg-canvas-bg border border-outline-subtle/60 hover:border-slate-mid p-lg lg:p-xl flex items-center justify-between gap-md bento-card-hover"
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
            className="px-2xl py-md rounded-full bg-card-surface text-on-card-surface border border-outline-subtle font-label text-label-lg hover:bg-neutral-subtle hover:border-slate-mid pill-interactive text-center"
          >
            Back to Dashboard
          </Link>
          <Link
            href="/arena?new=1"
            className="inline-flex items-center justify-center gap-sm px-2xl py-md rounded-full bg-gradient-to-r from-berry via-berry-soft to-slate-deep text-on-berry border border-acid-yellow/40 shadow-[0_8px_24px_rgba(150,41,28,0.4)] font-label text-label-lg pill-interactive"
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
