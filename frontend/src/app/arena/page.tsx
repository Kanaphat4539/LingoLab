"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { API_BASE_URL, apiFetch } from "@/lib/api";
import { useSync } from "@/context/SyncContext";
import { detectDeviceType, formatClock } from "@/lib/format";

interface ChoiceItem {
  id: string;
  text: string;
}

interface ArenaQuestion {
  id: string;
  module_id: string;
  exam_type: "TOEIC" | "EXIT_EXAM";
  skill: "listening" | "reading" | "grammar" | "writing";
  sub_category: string;
  badge_label?: string;
  passage?: string | null;
  highlights: string[];
  prompt: string;
  audio_url?: string | null;
  audio_transcript?: string | null;
  audio_duration_sec?: number | null;
  choices: ChoiceItem[];
}

interface HydratedSession {
  id: string;
  title: string;
  mode: string;
  status: "active" | "paused" | "completed";
  device_type: "desktop" | "mobile";
  duration_sec: number;
  current_index: number;
  total_questions: number;
  hp_left: number;
  combo: number;
  max_combo: number;
  xp_earned: number;
  correct_count: number;
  used_powerups: string[];
  powerup_effects: Record<
    string,
    { eliminated?: string[]; hint?: string }
  >;
  questions: ArenaQuestion[];
}

interface AnswerResult {
  is_correct: boolean;
  selected_choice: string;
  correct_choice: string;
  correct_text: string;
  xp_awarded: number;
  combo: number;
  max_combo: number;
  multiplier: number;
  hp_left: number;
  explanation: string;
  next_index: number;
  total_questions: number;
  session_completed: boolean;
}

const WAVEFORM_HEIGHTS = [4, 7, 9, 5, 10, 6, 8, 4, 7, 9, 5, 6, 4, 8, 5, 3];
const SPEED_STEPS = [1.0, 1.25, 1.5, 0.75];

function renderHighlightedText(
  text: string,
  highlights: string[]
): React.ReactNode {
  if (!highlights || highlights.length === 0) return text;
  const escaped = highlights
    .filter((h) => h.trim().length > 0)
    .map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (escaped.length === 0) return text;

  const regex = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = text.split(regex);

  return parts.map((part, idx) => {
    const isMatch = highlights.some(
      (h) => h.toLowerCase() === part.toLowerCase()
    );
    if (isMatch) {
      return (
        <mark
          key={idx}
          className="bg-acid-yellow/25 text-acid-yellow px-1.5 py-0.5 rounded-sm font-semibold"
        >
          {part}
        </mark>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function ArenaContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedSessionId = searchParams.get("session_id");
  const forceNew = searchParams.get("new") === "1";

  const { sendWsHeartbeat, refreshProfile, loadingAuth } = useSync();

  const [session, setSession] = useState<HydratedSession | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [hpLeft, setHpLeft] = useState(3);
  const [combo, setCombo] = useState(0);
  const [usedPowerups, setUsedPowerups] = useState<string[]>([]);
  const [eliminatedChoices, setEliminatedChoices] = useState<string[]>([]);
  const [revealedHint, setRevealedHint] = useState<string | null>(null);

  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<AnswerResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loadingSession, setLoadingSession] = useState(true);
  const [isAfkPaused, setIsAfkPaused] = useState(false);

  // Audio Player State
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioProgressSec, setAudioProgressSec] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);

  // Sync & Timing Refs
  const unsyncedSecRef = useRef(0);
  const questionStartTimeRef = useRef<number>(Date.now());
  const sessionIdRef = useRef<string | null>(null);
  const questionIndexRef = useRef<number>(0);

  useEffect(() => {
    sessionIdRef.current = session?.id ?? null;
  }, [session?.id]);

  useEffect(() => {
    questionIndexRef.current = questionIndex;
  }, [questionIndex]);

  const stopAudioPlayback = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlayingAudio(false);
    setAudioProgressSec(0);
  }, []);

  // Flush Heartbeat to FastAPI / WebSocket
  const flushHeartbeat = useCallback(
    async (statusOverride: "active" | "paused" = "active") => {
      const sid = sessionIdRef.current;
      if (!sid) return;
      const delta = unsyncedSecRef.current;
      unsyncedSecRef.current = 0;

      const sentViaWs = sendWsHeartbeat({
        session_id: sid,
        delta_sec: delta,
        current_index: questionIndexRef.current,
        status: statusOverride,
      });

      if (!sentViaWs) {
        try {
          await apiFetch("/api/sessions/heartbeat", {
            method: "POST",
            body: JSON.stringify({
              session_id: sid,
              delta_sec: delta,
              device_type: detectDeviceType(),
              current_index: questionIndexRef.current,
              status: statusOverride,
            }),
          });
        } catch {
          // ignore transient error
        }
      }
    },
    [sendWsHeartbeat]
  );

  // Load Active Session or Start a Default Quest
  useEffect(() => {
    if (!loadingAuth && !window.localStorage.getItem("lingolab_token")) {
      router.replace("/login");
      return;
    }

    let mounted = true;
    const initArena = async () => {
      setLoadingSession(true);
      try {
        let hydrated: HydratedSession | null = null;

        if (!forceNew) {
          const query = requestedSessionId
            ? `?session_id=${encodeURIComponent(requestedSessionId)}`
            : "";
          const activeRes = await apiFetch<{
            session: HydratedSession | null;
          }>(`/api/sessions/active${query}`);
          if (
            activeRes.session &&
            activeRes.session.status !== "completed" &&
            activeRes.session.current_index < activeRes.session.questions.length
          ) {
            hydrated = activeRes.session;
          }
        }

        if (!hydrated) {
          const created = await apiFetch<{ session: HydratedSession }>(
            "/api/sessions/start",
            {
              method: "POST",
              body: JSON.stringify({
                mode: "boss_quest",
                device_type: detectDeviceType(),
                question_count: 8,
              }),
            }
          );
          hydrated = created.session;
        }

        if (!mounted || !hydrated) return;

        const idx = Math.min(
          hydrated.current_index,
          Math.max(0, hydrated.questions.length - 1)
        );
        const currentQ = hydrated.questions[idx];
        const qEffects = currentQ
          ? hydrated.powerup_effects?.[currentQ.id] || {}
          : {};

        setSession(hydrated);
        setQuestionIndex(idx);
        setElapsedSec(hydrated.duration_sec);
        setHpLeft(hydrated.hp_left);
        setCombo(hydrated.combo);
        setUsedPowerups(hydrated.used_powerups || []);
        setEliminatedChoices(qEffects.eliminated || []);
        setRevealedHint(qEffects.hint || null);
        questionStartTimeRef.current = Date.now();
      } catch {
        if (!window.localStorage.getItem("lingolab_token")) {
          router.replace("/login");
        }
      } finally {
        if (mounted) setLoadingSession(false);
      }
    };

    initArena();
    return () => {
      mounted = false;
      stopAudioPlayback();
    };
  }, [forceNew, loadingAuth, requestedSessionId, router, stopAudioPlayback]);

  // Anti-AFK: Page Visibility API
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        setIsAfkPaused(true);
        stopAudioPlayback();
        flushHeartbeat("paused");
      } else {
        setIsAfkPaused(false);
        flushHeartbeat("active");
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [flushHeartbeat, stopAudioPlayback]);

  // 1s Local Study Timer + 10s Heartbeat Auto-Save
  useEffect(() => {
    if (!session || loadingSession || isAfkPaused) return;

    const timer = setInterval(() => {
      if (document.hidden) return;
      setElapsedSec((prev) => prev + 1);
      unsyncedSecRef.current += 1;

      if (unsyncedSecRef.current >= 10) {
        flushHeartbeat("active");
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [flushHeartbeat, isAfkPaused, loadingSession, session]);

  const currentQuestion = useMemo(() => {
    if (!session || !session.questions.length) return null;
    return session.questions[questionIndex] || null;
  }, [questionIndex, session]);

  // Audio playback toggling (HTML5 Audio stream + native English TTS voice synced to speed!)
  const toggleAudioPlay = () => {
    if (!currentQuestion) return;

    if (isPlayingAudio) {
      stopAudioPlayback();
      return;
    }

    setIsPlayingAudio(true);
    setAudioProgressSec(0);

    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {
        // fallback handled by timer/speechSynthesis
      });
    }

    if (
      typeof window !== "undefined" &&
      "speechSynthesis" in window &&
      currentQuestion.audio_transcript
    ) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(
        currentQuestion.audio_transcript
      );
      utterance.lang = "en-US";
      utterance.rate = playbackSpeed;
      utterance.onend = () => {
        setIsPlayingAudio(false);
      };
      window.speechSynthesis.speak(utterance);
    }
  };

  // Update Audio Progress Bar while playing
  useEffect(() => {
    if (!isPlayingAudio || !currentQuestion) return;
    const totalDur = currentQuestion.audio_duration_sec || 11;
    const interval = setInterval(() => {
      setAudioProgressSec((prev) => {
        const next = prev + 0.25 * playbackSpeed;
        if (next >= totalDur) {
          setIsPlayingAudio(false);
          return totalDur;
        }
        return next;
      });
    }, 250);
    return () => clearInterval(interval);
  }, [currentQuestion, isPlayingAudio, playbackSpeed]);

  const cyclePlaybackSpeed = () => {
    const idx = SPEED_STEPS.indexOf(playbackSpeed);
    const nextSpeed = SPEED_STEPS[(idx + 1) % SPEED_STEPS.length];
    setPlaybackSpeed(nextSpeed);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed;
    }
  };

  const handleUsePowerup = async (type: "50_50" | "hint") => {
    if (!session || !currentQuestion || feedback) return;
    if (usedPowerups.includes(type)) return;

    try {
      const res = await apiFetch<{
        effect: { eliminated?: string[]; hint?: string };
        used_powerups: string[];
      }>("/api/sessions/powerup", {
        method: "POST",
        body: JSON.stringify({
          session_id: session.id,
          question_id: currentQuestion.id,
          powerup_type: type,
        }),
      });
      setUsedPowerups(res.used_powerups);
      if (res.effect.eliminated) {
        setEliminatedChoices(res.effect.eliminated);
        if (
          selectedChoice &&
          res.effect.eliminated.includes(selectedChoice)
        ) {
          setSelectedChoice(null);
        }
      }
      if (res.effect.hint) {
        setRevealedHint(res.effect.hint);
      }
    } catch {
      // ignore if already used
    }
  };

  const handleCheckOrAdvance = async () => {
    if (!session || !currentQuestion) return;

    // If feedback is already displayed, advance to next question or result screen
    if (feedback) {
      stopAudioPlayback();
      if (
        feedback.session_completed ||
        questionIndex + 1 >= session.questions.length ||
        hpLeft <= 0
      ) {
        await flushHeartbeat("active");
        await apiFetch("/api/sessions/finish", {
          method: "POST",
          body: JSON.stringify({
            session_id: session.id,
            device_type: detectDeviceType(),
          }),
        });
        await refreshProfile();
        router.push(`/result?session_id=${session.id}`);
        return;
      }

      const nextIdx = questionIndex + 1;
      const nextQ = session.questions[nextIdx];
      const qEffects = nextQ ? session.powerup_effects?.[nextQ.id] || {} : {};
      setQuestionIndex(nextIdx);
      setSelectedChoice(null);
      setFeedback(null);
      setEliminatedChoices(qEffects.eliminated || []);
      setRevealedHint(qEffects.hint || null);
      questionStartTimeRef.current = Date.now();
      return;
    }

    // Submit Selected Choice
    if (!selectedChoice || submitting) return;
    setSubmitting(true);
    try {
      await flushHeartbeat("active");
      const spentSec = Math.max(
        1,
        Math.round((Date.now() - questionStartTimeRef.current) / 1000)
      );
      const ans = await apiFetch<AnswerResult>("/api/sessions/answer", {
        method: "POST",
        body: JSON.stringify({
          session_id: session.id,
          question_id: currentQuestion.id,
          selected_choice: selectedChoice,
          time_spent_sec: spentSec,
          device_type: detectDeviceType(),
        }),
      });
      setFeedback(ans);
      setHpLeft(ans.hp_left);
      setCombo(ans.combo);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExitArena = async () => {
    stopAudioPlayback();
    await flushHeartbeat("paused");
    await refreshProfile();
    router.push("/home");
  };

  if (loadingSession || !session || !currentQuestion) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas-bg">
        <div className="inline-flex items-center gap-sm px-xl py-md rounded-full bg-card-surface shadow-[0_8px_24px_rgba(20,21,23,0.04)]">
          <span className="w-2.5 h-2.5 rounded-full bg-sync-green animate-ping" />
          <span className="font-label text-label-lg">
            Syncing Arena Quest...
          </span>
        </div>
      </div>
    );
  }

  const totalQs = session.questions.length;
  const progressPct = Math.min(
    100,
    Math.round(((questionIndex + (feedback ? 1 : 0.4)) / totalQs) * 100)
  );
  const totalAudioDur = currentQuestion.audio_duration_sec || 11;
  const activeWaveBars = Math.round(
    (Math.min(audioProgressSec, totalAudioDur) / totalAudioDur) *
      WAVEFORM_HEIGHTS.length
  );

  return (
    <div className="min-h-screen w-full px-lg pt-lg pb-2xl lg:p-2xl flex flex-col justify-between gap-lg lg:gap-2xl max-w-[1160px] mx-auto">
      {currentQuestion.audio_url && (
        <audio
          ref={audioRef}
          src={`${API_BASE_URL}${currentQuestion.audio_url}`}
          preload="auto"
        />
      )}

      {/* Top Gameplay HUD Bar */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-md lg:gap-xl">
        <div className="flex items-center justify-between lg:justify-start gap-sm lg:gap-lg flex-1">
          <button
            type="button"
            onClick={handleExitArena}
            aria-label="Pause & Exit Arena"
            title="Save progress & return to Quest Hub"
            className="w-9 h-9 lg:w-11 lg:h-11 rounded-full bg-card-surface border border-outline-subtle text-on-card-surface flex items-center justify-center hover:bg-neutral-subtle transition-colors duration-state-change shrink-0"
          >
            <span className="material-symbols-outlined text-title-md lg:text-title-lg">
              close
            </span>
          </button>

          {/* Desktop Progress Bar */}
          <div className="hidden lg:flex flex-1 max-w-lg flex-col gap-xs">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-text-secondary">
                {currentQuestion.badge_label ||
                  `${currentQuestion.exam_type} • ${currentQuestion.sub_category}`}
              </span>
              <span className="font-metric text-label-md text-on-card-surface tabular-nums">
                Question {questionIndex + 1} / {totalQs}
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-card-surface border border-outline-subtle overflow-hidden">
              <div
                className="h-full rounded-full bg-acid-yellow transition-all duration-surface-enter"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Mobile Compact Status Pills */}
          <div className="flex lg:hidden items-center gap-xs">
            <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-card-surface border border-outline-subtle font-metric text-label-md tabular-nums">
              <span
                className={`w-2 h-2 rounded-full ${
                  isAfkPaused
                    ? "bg-error-red"
                    : "bg-sync-green animate-pulse"
                }`}
              />
              <span>{formatClock(elapsedSec)}</span>
            </span>
            <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-card-surface border border-outline-subtle font-metric text-label-md tabular-nums">
              <span className="material-symbols-outlined icon-filled text-error-red text-body-md">
                favorite
              </span>
              <span>{hpLeft}</span>
            </span>
            <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-matte-black text-acid-yellow font-label text-label-md tabular-nums">
              {combo}x
            </span>
          </div>
        </div>

        {/* Mobile Progress Bar */}
        <div className="flex lg:hidden flex-col gap-xs">
          <div className="flex justify-between text-label-md font-label">
            <span className="text-text-secondary">
              {currentQuestion.sub_category}
            </span>
            <span className="tabular-nums">
              {questionIndex + 1} / {totalQs}
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-card-surface border border-outline-subtle overflow-hidden">
            <div
              className="h-full rounded-full bg-acid-yellow transition-all duration-surface-enter"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Desktop Right Status Pills */}
        <div className="hidden lg:flex items-center gap-md">
          <span
            role="status"
            title={
              isAfkPaused
                ? "Anti-AFK: Timer paused while tab inactive"
                : "Heartbeat auto-syncing every 10s"
            }
            className="inline-flex items-center gap-xs px-lg py-sm rounded-full bg-card-surface border border-outline-subtle font-metric text-label-lg tabular-nums"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isAfkPaused ? "bg-error-red" : "bg-sync-green animate-pulse"
              }`}
            />
            <span>
              {isAfkPaused ? `${formatClock(elapsedSec)} (Paused)` : formatClock(elapsedSec)}
            </span>
          </span>
          <span className="inline-flex items-center gap-xs px-lg py-sm rounded-full bg-card-surface border border-outline-subtle font-metric text-label-lg tabular-nums">
            <span className="material-symbols-outlined icon-filled text-error-red text-title-md">
              favorite
            </span>
            <span>{hpLeft}</span>
          </span>
          <span className="inline-flex items-center gap-xs px-lg py-sm rounded-full bg-matte-black text-acid-yellow font-label text-label-lg tabular-nums">
            <span className="material-symbols-outlined icon-filled text-title-md">
              local_fire_department
            </span>
            <span>{combo}x Combo</span>
          </span>
        </div>
      </header>

      {/* Main Question Stage */}
      <main className="flex flex-col gap-md lg:gap-xl my-auto">
        {/* Dark Matte-Black Question Card */}
        <section className="bg-matte-black text-on-matte-black rounded-2xl p-xl lg:p-3xl shadow-[0_12px_32px_rgba(20,21,23,0.08)] flex flex-col gap-lg lg:gap-2xl">
          <div className="flex items-center justify-between gap-md">
            <span className="px-md py-xs rounded-full bg-white/10 font-label text-label-md text-acid-yellow capitalize">
              {currentQuestion.skill === "listening"
                ? "Audio Question • Speed Adjustable"
                : `${currentQuestion.skill} • Key Terms Highlighted`}
            </span>
            <span className="font-label text-label-md text-dark-muted">
              Synced Live
            </span>
          </div>

          {/* Listening Skill: Interactive Audio Waveform Player */}
          {currentQuestion.skill === "listening" && (
            <div className="bg-white/5 border border-white/10 rounded-xl p-md lg:p-xl flex items-center gap-md lg:gap-xl">
              <button
                type="button"
                onClick={toggleAudioPlay}
                aria-label={isPlayingAudio ? "Pause audio" : "Play audio track"}
                className="w-11 h-11 lg:w-14 lg:h-14 rounded-full bg-acid-yellow text-on-acid-yellow flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(232,241,88,0.4)] hover:bg-acid-yellow-soft transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined icon-filled text-title-lg lg:text-headline-md">
                  {isPlayingAudio ? "pause" : "play_arrow"}
                </span>
              </button>

              {/* Waveform Bars */}
              <div
                className="flex-1 flex items-center gap-xs h-8 lg:h-10"
                aria-label="Audio waveform"
              >
                {WAVEFORM_HEIGHTS.map((h, i) => {
                  const isFilled =
                    i < activeWaveBars || (!isPlayingAudio && audioProgressSec === 0 && i < 7);
                  return (
                    <span
                      key={i}
                      style={{ height: `${h * 3.6}px` }}
                      className={`w-1 lg:w-1.5 rounded-full transition-colors duration-state-change ${
                        isFilled ? "bg-acid-yellow" : "bg-white/25"
                      }`}
                    />
                  );
                })}
              </div>

              <span className="hidden sm:inline font-metric text-body-sm text-dark-muted tabular-nums">
                0:{String(Math.floor(audioProgressSec)).padStart(2, "0")} / 0:
                {String(totalAudioDur).padStart(2, "0")}
              </span>
              <button
                type="button"
                onClick={cyclePlaybackSpeed}
                title="Adjust audio speed"
                className="px-sm lg:px-md py-xs rounded-full bg-white/10 text-on-matte-black font-metric text-label-md hover:bg-white/20 tabular-nums transition-colors duration-state-change"
              >
                {playbackSpeed.toFixed(playbackSpeed % 1 === 0 ? 1 : 2)}x
              </button>
            </div>
          )}

          {/* Reading / Grammar / Writing Skill: Passage with Keyword Highlighting */}
          {currentQuestion.passage && (
            <div className="bg-white/5 border border-white/10 rounded-xl p-lg lg:p-xl text-body-md lg:text-title-md text-on-matte-black/90 leading-relaxed whitespace-pre-line">
              {renderHighlightedText(
                currentQuestion.passage,
                currentQuestion.highlights
              )}
            </div>
          )}

          {/* Question Prompt Text (with keyword highlight support) */}
          <h1 className="font-headline text-title-lg lg:text-headline-md text-on-matte-black">
            {renderHighlightedText(
              currentQuestion.prompt,
              currentQuestion.highlights
            )}
          </h1>

          {/* Revealed Grammar / Listening Hint Banner */}
          {revealedHint && (
            <div className="px-lg py-md rounded-xl bg-acid-yellow/15 border border-acid-yellow/40 text-acid-yellow flex items-start gap-sm text-body-sm">
              <span className="material-symbols-outlined icon-filled text-title-md shrink-0">
                lightbulb
              </span>
              <span>
                <strong>Hint:</strong> {revealedHint}
              </span>
            </div>
          )}
        </section>

        {/* Answer Choices (Stacked on Mobile, 2x2 Tactile Grid on Desktop) */}
        <section
          aria-label="Answer choices"
          className="grid grid-cols-1 lg:grid-cols-2 gap-sm lg:gap-lg"
        >
          {currentQuestion.choices.map((choice) => {
            const isEliminated = eliminatedChoices.includes(choice.id);
            const isSelected = selectedChoice === choice.id;
            const isCorrectChoice =
              feedback && feedback.correct_choice === choice.id;
            const isWrongSelected =
              feedback && !feedback.is_correct && isSelected;

            let cardClasses =
              "bg-card-surface text-on-card-surface rounded-xl p-lg lg:p-xl border-2 border-transparent shadow-[0_8px_24px_rgba(20,21,23,0.04)] hover:border-outline-subtle flex items-center justify-between gap-md lg:gap-lg text-left transition-all duration-state-change";
            let badgeClasses =
              "w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-canvas-bg text-on-card-surface font-headline text-label-lg lg:text-title-md flex items-center justify-center shrink-0";

            if (isEliminated) {
              cardClasses =
                "bg-card-surface/40 text-text-secondary/40 rounded-xl p-lg lg:p-xl border-2 border-dashed border-outline-subtle flex items-center justify-between gap-md lg:gap-lg text-left opacity-45 cursor-not-allowed line-through";
            } else if (isCorrectChoice) {
              cardClasses =
                "bg-matte-black text-on-matte-black rounded-xl p-lg lg:p-xl border-2 border-sync-green shadow-[0_8px_24px_rgba(20,21,23,0.08)] flex items-center justify-between gap-md lg:gap-lg text-left";
              badgeClasses =
                "w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-sync-green text-matte-black font-headline text-label-lg lg:text-title-md flex items-center justify-center shrink-0";
            } else if (isWrongSelected) {
              cardClasses =
                "bg-error-tint text-on-error-tint rounded-xl p-lg lg:p-xl border-2 border-error-red flex items-center justify-between gap-md lg:gap-lg text-left";
              badgeClasses =
                "w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-error-red text-on-matte-black font-headline text-label-lg lg:text-title-md flex items-center justify-center shrink-0";
            } else if (isSelected) {
              cardClasses =
                "bg-matte-black text-on-matte-black rounded-xl p-lg lg:p-xl border-2 border-acid-yellow shadow-[0_8px_24px_rgba(20,21,23,0.08)] flex items-center justify-between gap-md lg:gap-lg text-left transition-all duration-state-change";
              badgeClasses =
                "w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-acid-yellow text-on-acid-yellow font-headline text-label-lg lg:text-title-md flex items-center justify-center shrink-0";
            }

            return (
              <button
                key={choice.id}
                type="button"
                disabled={isEliminated || Boolean(feedback)}
                aria-pressed={isSelected}
                onClick={() => setSelectedChoice(choice.id)}
                className={cardClasses}
              >
                <div className="flex items-center gap-md lg:gap-lg">
                  <span className={badgeClasses}>{choice.id}</span>
                  <span className="font-title text-body-sm lg:text-title-md">
                    {choice.text}
                  </span>
                </div>

                {(isSelected || isCorrectChoice) && !isWrongSelected && (
                  <span
                    className={`material-symbols-outlined icon-filled text-title-md lg:text-title-lg shrink-0 ${
                      isCorrectChoice ? "text-sync-green" : "text-acid-yellow"
                    }`}
                  >
                    check_circle
                  </span>
                )}
                {isWrongSelected && (
                  <span className="material-symbols-outlined icon-filled text-error-red text-title-md lg:text-title-lg shrink-0">
                    cancel
                  </span>
                )}
              </button>
            );
          })}
        </section>

        {/* Mobile Feedback Toast */}
        {feedback && (
          <div
            role="status"
            className={`lg:hidden p-md rounded-xl flex flex-col gap-xs ${
              feedback.is_correct
                ? "bg-sync-green-tint text-on-sync-green-tint"
                : "bg-error-tint text-on-error-tint"
            }`}
          >
            <span className="font-label text-label-md">
              {feedback.is_correct
                ? `+${feedback.xp_awarded} XP (${feedback.multiplier}x) • Correct!`
                : `Incorrect • Correct answer: ${feedback.correct_choice}`}
            </span>
            <span className="text-label-md">{feedback.explanation}</span>
          </div>
        )}
      </main>

      {/* Bottom Bar with Power-ups, Desktop Floating Feedback Toast & Check Answer CTA */}
      <footer className="flex items-center justify-between gap-sm lg:gap-xl">
        <div className="flex items-center gap-xs lg:gap-md">
          <button
            type="button"
            disabled={usedPowerups.includes("50_50") || Boolean(feedback)}
            onClick={() => handleUsePowerup("50_50")}
            title="Eliminate 2 wrong choices (once per quest)"
            className={`inline-flex items-center justify-center gap-xs w-11 h-11 lg:w-auto lg:h-auto lg:px-lg lg:py-md rounded-full border font-label text-label-md transition-colors duration-state-change ${
              usedPowerups.includes("50_50")
                ? "bg-canvas-bg border-outline-subtle text-text-secondary/50 cursor-not-allowed"
                : "bg-card-surface border-outline-subtle text-on-card-surface hover:bg-neutral-subtle"
            }`}
          >
            <span className="hidden lg:inline material-symbols-outlined text-title-md">
              filter_2
            </span>
            <span>50/50</span>
          </button>

          <button
            type="button"
            disabled={usedPowerups.includes("hint") || Boolean(feedback)}
            onClick={() => handleUsePowerup("hint")}
            title="Show grammar/listening hint (once per quest)"
            className={`inline-flex items-center justify-center gap-xs w-11 h-11 lg:w-auto lg:h-auto lg:px-lg lg:py-md rounded-full border font-label text-label-md transition-colors duration-state-change ${
              usedPowerups.includes("hint")
                ? "bg-canvas-bg border-outline-subtle text-text-secondary/50 cursor-not-allowed"
                : "bg-card-surface border-outline-subtle text-on-card-surface hover:bg-neutral-subtle"
            }`}
          >
            <span className="material-symbols-outlined text-title-md">
              lightbulb
            </span>
            <span className="hidden lg:inline">Hint</span>
          </button>
        </div>

        {/* Desktop Sleek Floating Feedback Toast */}
        {feedback && (
          <div
            role="status"
            className={`hidden lg:flex items-center gap-md px-xl py-md rounded-full bg-card-surface border shadow-[0_8px_24px_rgba(20,21,23,0.06)] max-w-xl ${
              feedback.is_correct ? "border-sync-green" : "border-error-red"
            }`}
          >
            <span
              className={`px-md py-xs rounded-full font-label text-label-md tabular-nums shrink-0 ${
                feedback.is_correct
                  ? "bg-sync-green-tint text-on-sync-green-tint"
                  : "bg-error-tint text-on-error-tint"
              }`}
            >
              {feedback.is_correct
                ? `+${feedback.xp_awarded} XP (${feedback.multiplier}x) • Correct!`
                : "-1 HP • Incorrect"}
            </span>
            <span className="text-body-sm text-on-card-surface line-clamp-2">
              {feedback.explanation}
            </span>
          </div>
        )}

        <button
          type="button"
          disabled={(!selectedChoice && !feedback) || submitting}
          onClick={handleCheckOrAdvance}
          className="flex-1 lg:flex-none px-xl lg:px-3xl py-md lg:py-lg rounded-full bg-acid-yellow text-on-acid-yellow font-label text-label-lg hover:bg-acid-yellow-soft disabled:opacity-50 transition-colors duration-state-change"
        >
          {feedback
            ? feedback.session_completed ||
              questionIndex + 1 >= totalQs ||
              hpLeft <= 0
              ? "View Quest Summary"
              : "Next Question"
            : submitting
            ? "Checking..."
            : "Check Answer"}
        </button>
      </footer>
    </div>
  );
}

export default function ArenaPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-canvas-bg">
          <span className="font-label text-label-lg">Loading Arena...</span>
        </div>
      }
    >
      <ArenaContent />
    </Suspense>
  );
}
