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
import {
  getCharacterMeta,
  MascotMood,
  resolveMascotSprite,
  useMascot,
} from "@/context/MascotContext";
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

const CHOICE_TINTS: Record<string, { card: string; badge: string }> = {
  A: {
    card: "from-card-surface via-card-surface to-slate-deep/35",
    badge: "from-slate-deep to-slate-mid",
  },
  B: {
    card: "from-card-surface via-card-surface to-slate-mid/25",
    badge: "from-slate-mid to-olive-dark-start",
  },
  C: {
    card: "from-card-surface via-card-surface to-olive-dark-end/45",
    badge: "from-slate-mid to-olive-dark-end",
  },
  D: {
    card: "from-card-surface via-card-surface to-berry/20",
    badge: "from-olive-dark-start to-berry/80",
  },
};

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
  const { character, cycleCharacter, setShowSheetModal } = useMascot();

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

  // Live Arena Mascot Companion State
  const [arenaMood, setArenaMood] = useState<MascotMood>("idle");
  const [arenaSpeech, setArenaSpeech] = useState<string>(
    "ตั้งสติดีๆ นะ! ดูคำสำคัญที่ไฮไลต์สีครีมไว้ให้ แล้วเลือกคำตอบที่มั่นใจได้เลย!"
  );
  const [sparkText, setSparkText] = useState<string | null>(null);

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

  const triggerSpark = (label: string) => {
    setSparkText(label);
    setTimeout(() => setSparkText(null), 1100);
  };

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
        setArenaMood("happy");
        setArenaSpeech("กลับมาแล้ว! ระบบ Anti-AFK เดินเวลาเรียนต่อให้ทันที ลุยต่อกันเลย!");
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

  // Refresh Mascot prompt when question changes
  useEffect(() => {
    if (!currentQuestion || feedback) return;
    setArenaMood("idle");
    if (currentQuestion.skill === "listening") {
      setArenaSpeech(
        "ข้อนี้เป็นพาร์ทฟัง! กดปุ่ม Play ฟังเสียงชัดๆ แล้วจับ Question Word ตัวแรกให้แม่นนะ!"
      );
    } else if (currentQuestion.skill === "reading") {
      setArenaSpeech(
        "พาร์ทอ่าน! สังเกตคำที่ไฮไลต์ในบทความ แล้วเทียบความหมายกับตัวเลือก A–D ได้เลย!"
      );
    } else if (currentQuestion.skill === "grammar") {
      setArenaSpeech(
        "โจทย์ Grammar! เช็กคำหน้า-หลังช่องว่าง และประธานเอกพจน์/พหูพจน์ดีๆ นะ!"
      );
    } else {
      setArenaSpeech(
        "พาร์ท Writing & Clauses! ดูความสอดคล้องของโครงสร้างประโยคและคำเชื่อมให้เป๊ะ!"
      );
    }
  }, [currentQuestion, feedback]);

  // Audio playback toggling
  const toggleAudioPlay = () => {
    if (!currentQuestion) return;

    if (isPlayingAudio) {
      stopAudioPlayback();
      return;
    }

    setIsPlayingAudio(true);
    setAudioProgressSec(0);
    setArenaMood("thinking");
    setArenaSpeech("ชู่วว... กำลังตั้งใจฟังเสียงไปพร้อมกับคุณเลย จับคีย์เวิร์ดดีๆ นะ!");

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
    setArenaMood("happy");
    setArenaSpeech(`ปรับความเร็วเสียงเป็น ${nextSpeed}x แล้ว ซ้อมฟังตามจังหวะที่ถนัดได้เลย!`);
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
        setArenaMood("happy");
        setArenaSpeech(
          `ชึ้บ! ตัดตัวเลือกหลอก (${res.effect.eliminated.join(
            ", "
          )}) ออกให้แล้ว เหลือแค่ 2 ช้อยส์ ลุยเลย!`
        );
        triggerSpark("50/50 Active!");
        if (
          selectedChoice &&
          res.effect.eliminated.includes(selectedChoice)
        ) {
          setSelectedChoice(null);
        }
      }
      if (res.effect.hint) {
        setRevealedHint(res.effect.hint);
        setArenaMood("thinking");
        setArenaSpeech(`คำใบ้จากคู่หู: ${res.effect.hint}`);
        triggerSpark("Hint Unlocked!");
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

      if (ans.is_correct) {
        setArenaMood("happy");
        triggerSpark(`+${ans.xp_awarded} XP!`);
        setArenaSpeech(
          ans.combo >= 3
            ? `สุดยอดดด! ${ans.combo}x Combo ไฟลุกแล้ว! เก็บเพิ่ม +${ans.xp_awarded} XP แม่นเหมือนจับวาง!`
            : `เย้! ตอบถูกเป๊ะเลย รับ +${ans.xp_awarded} XP ลุยข้อต่อไปกัน!`
        );
      } else {
        setArenaMood(character === "chibi" ? "shocked" : "encourage");
        triggerSpark("สู้ต่อนะ!");
        setArenaSpeech(
          `ไม่เป็นไรเลย! คำตอบที่ถูกคือข้อ ${ans.correct_choice} ลองอ่านกฎสั้นๆ ด้านล่างแล้วแก้มือข้อหน้ากัน!`
        );
      }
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
      <div className="min-h-screen flex flex-col items-center justify-center gap-md bg-canvas-bg">
        <img
          src="/mascots/bear-happy.png"
          alt="Loading Arena Mascot"
          className="w-24 h-24 object-contain animate-mascot-float"
        />
        <div className="inline-flex items-center gap-sm px-xl py-md rounded-full bg-card-surface border border-outline-subtle shadow-[0_12px_32px_rgba(0,0,0,0.35)]">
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

  const meta = getCharacterMeta(character);
  const primaryChar = character === "chibi" ? "chibi" : "bear";
  const primarySprite = resolveMascotSprite(primaryChar, arenaMood);
  const secondarySprite = resolveMascotSprite(
    "chibi",
    feedback && !feedback.is_correct ? "shocked" : arenaMood
  );

  const getWaveBarColor = (idx: number, isFilled: boolean) => {
    if (!isFilled) return "bg-white/20";
    if (idx < 3) return "bg-berry";
    if (idx < 5) return "bg-berry-soft";
    if (idx < 8) return "bg-slate-mid";
    return "bg-acid-yellow";
  };

  return (
    <div className="min-h-screen w-full bg-canvas-bg bg-gradient-to-br from-canvas-bg via-olive-dark-end/35 to-berry/15">
      <div className="min-h-screen w-full px-lg pt-lg pb-2xl lg:p-2xl flex flex-col justify-between gap-lg lg:gap-xl max-w-[1160px] mx-auto">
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
              className="w-9 h-9 lg:w-11 lg:h-11 rounded-full bg-gradient-to-br from-card-surface to-neutral-subtle border border-outline-subtle text-on-card-surface flex items-center justify-center hover:border-acid-yellow/60 pill-interactive shrink-0"
            >
              <span className="material-symbols-outlined text-title-md lg:text-title-lg">
                close
              </span>
            </button>

            {/* Desktop Progress Bar */}
            <div className="hidden lg:flex flex-1 max-w-lg flex-col gap-xs">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-acid-yellow">
                  {currentQuestion.badge_label ||
                    `${currentQuestion.exam_type} • ${currentQuestion.sub_category}`}
                </span>
                <span className="font-metric text-label-md text-on-card-surface tabular-nums">
                  Question {questionIndex + 1} / {totalQs}
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-card-surface border border-outline-subtle overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-berry via-slate-mid to-acid-yellow transition-all duration-surface-enter"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Mobile Compact Status Pills */}
            <div className="flex lg:hidden items-center gap-xs">
              <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-gradient-to-r from-card-surface to-sync-green-tint/70 border border-sync-green/40 font-metric text-label-md tabular-nums">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isAfkPaused
                      ? "bg-error-red"
                      : "bg-sync-green animate-pulse"
                  }`}
                />
                <span>{formatClock(elapsedSec)}</span>
              </span>
              <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-gradient-to-r from-card-surface to-error-tint/80 border border-berry/50 font-metric text-label-md tabular-nums">
                <span className="material-symbols-outlined icon-filled text-berry-soft text-body-md">
                  favorite
                </span>
                <span>{hpLeft}</span>
              </span>
              <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-gradient-to-r from-berry via-berry-soft to-slate-deep text-on-berry border border-acid-yellow/50 font-label text-label-md tabular-nums">
                {combo}x
              </span>
            </div>
          </div>

          {/* Mobile Progress Bar */}
          <div className="flex lg:hidden flex-col gap-xs">
            <div className="flex justify-between text-label-md font-label">
              <span className="text-acid-yellow">
                {currentQuestion.sub_category}
              </span>
              <span className="tabular-nums">
                {questionIndex + 1} / {totalQs}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-card-surface border border-outline-subtle overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-berry via-slate-mid to-acid-yellow transition-all duration-surface-enter"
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
              className="inline-flex items-center gap-xs px-lg py-sm rounded-full bg-gradient-to-r from-card-surface to-sync-green-tint/70 border border-sync-green/40 font-metric text-label-lg tabular-nums"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isAfkPaused ? "bg-error-red" : "bg-sync-green animate-pulse"
                }`}
              />
              <span>
                {isAfkPaused
                  ? `${formatClock(elapsedSec)} (Paused)`
                  : formatClock(elapsedSec)}
              </span>
            </span>

            <span className="inline-flex items-center gap-xs px-lg py-sm rounded-full bg-gradient-to-r from-card-surface to-error-tint/80 border border-berry/50 font-metric text-label-lg tabular-nums">
              <span className="material-symbols-outlined icon-filled text-berry-soft text-title-md">
                favorite
              </span>
              <span>{hpLeft}</span>
            </span>

            <span
              key={combo}
              className={`inline-flex items-center gap-xs px-lg py-sm rounded-full bg-gradient-to-r from-berry via-berry-soft to-slate-deep text-on-berry border border-acid-yellow/50 shadow-[0_4px_16px_rgba(150,41,28,0.35)] font-label text-label-lg tabular-nums ${
                combo > 0 ? "animate-mascot-cheer" : ""
              }`}
            >
              <span className="material-symbols-outlined icon-filled text-acid-yellow text-title-md">
                local_fire_department
              </span>
              <span>{combo}x Combo</span>
            </span>
          </div>
        </header>

        {/* Main Question Stage */}
        <main className="flex flex-col gap-md lg:gap-lg my-auto">
          {/* Live Interactive Mascot Arena Coach Strip */}
          <section
            aria-label="Mascot Study Coach"
            className="bg-card-surface/90 backdrop-blur-md border border-slate-mid/40 hover:border-acid-yellow/50 rounded-2xl px-lg py-sm lg:px-xl lg:py-md flex items-center justify-between gap-md shadow-[0_10px_28px_rgba(0,0,0,0.28)] transition-colors"
          >
            <div className="flex items-center gap-md min-w-0">
              <div className="relative shrink-0 flex items-end">
                {sparkText && (
                  <span className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-20 px-sm py-0.5 rounded-full bg-acid-yellow text-on-acid-yellow font-label text-label-sm whitespace-nowrap animate-spark-rise">
                    {sparkText}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setArenaMood("happy");
                    triggerSpark("+กำลังใจ!");
                    setArenaSpeech(
                      "สู้ๆ นะ! ไม่ต้องรีบ ค่อยๆ ตัดช้อยส์ที่ไม่ใช่ออกทีละข้อ พวกเราเชียร์อยู่!"
                    );
                  }}
                  title="คลิกที่คู่หูเพื่อขอกำลังใจ!"
                  className="flex items-end mascot-stage focus:outline-none"
                >
                  <img
                    src={primarySprite}
                    alt={meta.name}
                    className={`w-14 h-14 lg:w-16 lg:h-16 object-contain ${
                      arenaMood === "happy"
                        ? "animate-mascot-cheer"
                        : arenaMood === "shocked"
                        ? "animate-mascot-shock"
                        : "animate-mascot-float"
                    }`}
                  />
                  {character === "duo" && (
                    <img
                      src={secondarySprite}
                      alt="Sprout Buddy"
                      className={`hidden sm:block w-12 h-12 lg:w-14 lg:h-14 -ml-4 object-contain ${
                        arenaMood === "happy"
                          ? "animate-mascot-cheer"
                          : "animate-mascot-float"
                      }`}
                    />
                  )}
                </button>
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-xs flex-wrap">
                  <span className="px-sm py-0.5 rounded-full bg-matte-black text-acid-yellow font-label text-label-sm">
                    {meta.name}
                  </span>
                  <span className="text-label-sm text-text-secondary">
                    • Live Arena Coach
                  </span>
                </div>
                <p className="text-body-sm lg:text-body-md text-on-card-surface mt-0.5">
                  {arenaSpeech}
                </p>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-xs shrink-0">
              <button
                type="button"
                onClick={cycleCharacter}
                title="สลับตัวละครคู่หู"
                className="px-md py-xs rounded-full bg-canvas-bg border border-outline-subtle hover:border-acid-yellow/50 text-text-secondary hover:text-on-card-surface font-label text-label-sm pill-interactive"
              >
                สลับคู่หู
              </button>
              <button
                type="button"
                onClick={() => setShowSheetModal(true)}
                title="ดูแผ่นแสดงแบบมาสคอต"
                className="w-8 h-8 rounded-full bg-canvas-bg border border-outline-subtle hover:border-acid-yellow/50 text-acid-yellow flex items-center justify-center pill-interactive"
              >
                <span className="material-symbols-outlined text-[16px]">
                  palette
                </span>
              </button>
            </div>
          </section>

          {/* Dark Holly-Teal Question Card with Snowy Mountain Backdrop */}
          <section className="bg-matte-black text-on-matte-black rounded-2xl p-xl lg:p-3xl border border-slate-mid/40 shadow-[0_16px_40px_rgba(24,79,97,0.35)] relative overflow-hidden flex flex-col gap-lg lg:gap-2xl">
            <img
              src="/images/winter-hero.png"
              alt="Snowy mountain sunrise backdrop"
              className="absolute inset-0 w-full h-full object-cover object-center opacity-25 pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-olive-dark-start/95 via-slate-deep/85 to-berry/55 pointer-events-none" />

            <div className="relative z-10 flex items-center justify-between gap-md">
              <span className="px-md py-xs rounded-full bg-gradient-to-r from-berry/80 to-slate-deep/80 border border-acid-yellow/40 font-label text-label-md text-acid-yellow capitalize">
                {currentQuestion.skill === "listening"
                  ? "Audio Question • Speed Adjustable"
                  : `${currentQuestion.skill} • Key Terms Highlighted`}
              </span>
              <span className="font-label text-label-md text-on-matte-black/90">
                Synced to Mobile
              </span>
            </div>

            {/* Listening Skill: Interactive Audio Waveform Player */}
            {currentQuestion.skill === "listening" && (
              <div className="relative z-10 bg-gradient-to-r from-canvas-bg/80 via-slate-deep/65 to-berry/35 border border-slate-mid/40 rounded-xl p-md lg:p-xl flex items-center gap-md lg:gap-xl">
                <button
                  type="button"
                  onClick={toggleAudioPlay}
                  aria-label={
                    isPlayingAudio ? "Pause audio" : "Play audio track"
                  }
                  className="w-11 h-11 lg:w-14 lg:h-14 rounded-full bg-gradient-to-br from-berry via-berry-soft to-slate-deep text-on-berry border border-acid-yellow/50 flex items-center justify-center shrink-0 shadow-[0_0_24px_rgba(252,232,184,0.35)] pill-interactive"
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
                      i < activeWaveBars ||
                      (!isPlayingAudio && audioProgressSec === 0 && i < 7);
                    return (
                      <span
                        key={i}
                        style={{ height: `${h * 3.6}px` }}
                        className={`w-1 lg:w-1.5 rounded-full transition-all duration-state-change ${getWaveBarColor(
                          i,
                          isFilled
                        )} ${isPlayingAudio && isFilled ? "animate-pulse" : ""}`}
                      />
                    );
                  })}
                </div>

                <span className="hidden sm:inline font-metric text-body-sm text-on-matte-black tabular-nums">
                  0:{String(Math.floor(audioProgressSec)).padStart(2, "0")} / 0:
                  {String(totalAudioDur).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  onClick={cyclePlaybackSpeed}
                  title="Adjust audio speed"
                  className="px-sm lg:px-md py-xs rounded-full bg-gradient-to-r from-slate-deep to-slate-mid/70 border border-white/20 text-on-matte-black font-metric text-label-md pill-interactive tabular-nums"
                >
                  {playbackSpeed.toFixed(playbackSpeed % 1 === 0 ? 1 : 2)}x
                </button>
              </div>
            )}

            {/* Reading / Grammar / Writing Skill: Passage with Keyword Highlighting */}
            {currentQuestion.passage && (
              <div className="relative z-10 bg-canvas-bg/45 backdrop-blur-sm border border-white/15 rounded-xl p-lg lg:p-xl text-body-md lg:text-title-md text-on-matte-black leading-relaxed whitespace-pre-line">
                {renderHighlightedText(
                  currentQuestion.passage,
                  currentQuestion.highlights
                )}
              </div>
            )}

            {/* Question Prompt Text */}
            <h1 className="relative z-10 font-headline text-title-lg lg:text-headline-md text-on-matte-black text-balance">
              {renderHighlightedText(
                currentQuestion.prompt,
                currentQuestion.highlights
              )}
            </h1>

            {/* Revealed Grammar / Listening Hint Banner */}
            {revealedHint && (
              <div className="relative z-10 px-lg py-md rounded-xl bg-canvas-bg/75 border border-acid-yellow/50 text-acid-yellow flex items-start gap-sm text-body-sm animate-bubble-pop">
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

              const tint = CHOICE_TINTS[choice.id] || CHOICE_TINTS.A;

              let cardClasses = `group bg-gradient-to-r ${tint.card} text-on-card-surface rounded-xl p-lg lg:p-xl border border-outline-subtle shadow-[0_8px_24px_rgba(20,21,23,0.18)] hover:border-acid-yellow/55 flex items-center justify-between gap-md lg:gap-lg text-left bento-card-hover`;
              let badgeClasses = `w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-gradient-to-br ${tint.badge} text-on-matte-black font-headline text-label-lg lg:text-title-md flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform`;

              if (isEliminated) {
                cardClasses =
                  "bg-card-surface/35 text-text-secondary/40 rounded-xl p-lg lg:p-xl border border-dashed border-outline-subtle flex items-center justify-between gap-md lg:gap-lg text-left opacity-45 cursor-not-allowed line-through";
              } else if (isCorrectChoice) {
                cardClasses =
                  "bg-gradient-to-r from-sync-green-tint via-olive-dark-start to-slate-deep text-on-matte-black rounded-xl p-lg lg:p-xl border-2 border-sync-green shadow-[0_10px_28px_rgba(34,197,94,0.28)] flex items-center justify-between gap-md lg:gap-lg text-left";
                badgeClasses =
                  "w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-sync-green text-on-acid-yellow font-headline text-label-lg lg:text-title-md flex items-center justify-center shrink-0";
              } else if (isWrongSelected) {
                cardClasses =
                  "bg-gradient-to-r from-error-tint via-card-surface to-berry/35 text-on-error-tint rounded-xl p-lg lg:p-xl border-2 border-berry-soft flex items-center justify-between gap-md lg:gap-lg text-left animate-mascot-shock";
                badgeClasses =
                  "w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-berry text-on-berry font-headline text-label-lg lg:text-title-md flex items-center justify-center shrink-0";
              } else if (isSelected) {
                cardClasses =
                  "bg-gradient-to-r from-olive-dark-start via-slate-deep to-berry/75 text-on-matte-black rounded-xl p-lg lg:p-xl border-2 border-acid-yellow shadow-[0_10px_28px_rgba(24,79,97,0.45)] flex items-center justify-between gap-md lg:gap-lg text-left bento-card-hover";
                badgeClasses =
                  "w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-gradient-to-br from-acid-yellow to-acid-yellow-soft text-on-acid-yellow font-headline text-label-lg lg:text-title-md flex items-center justify-center shrink-0";
              }

              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={isEliminated || Boolean(feedback)}
                  aria-pressed={isSelected}
                  onMouseEnter={() => {
                    if (!feedback && !isEliminated && !isSelected) {
                      setArenaMood("thinking");
                    }
                  }}
                  onMouseLeave={() => {
                    if (!feedback && !selectedChoice) {
                      setArenaMood("idle");
                    }
                  }}
                  onClick={() => {
                    setSelectedChoice(choice.id);
                    setArenaMood("encourage");
                    setArenaSpeech(
                      `เลือกข้อ ${choice.id} แล้ว! มั่นใจไหม? กดปุ่ม Check Answer สีแดงด้านล่างเพื่อตรวจคำตอบได้เลย!`
                    );
                  }}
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
                    <span className="material-symbols-outlined icon-filled text-on-error-tint text-title-md lg:text-title-lg shrink-0">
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
              className={`lg:hidden p-md rounded-xl border flex flex-col gap-xs animate-bubble-pop ${
                feedback.is_correct
                  ? "bg-sync-green-tint/90 border-sync-green text-on-sync-green-tint"
                  : "bg-error-tint/90 border-berry-soft text-on-error-tint"
              }`}
            >
              <span className="font-label text-label-md">
                {feedback.is_correct
                  ? `+${feedback.xp_awarded} XP (${feedback.multiplier}x) • Correct!`
                  : `Incorrect • Correct answer: ${feedback.correct_choice}`}
              </span>
              <span className="text-label-md text-on-card-surface">
                {feedback.explanation}
              </span>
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
              className={`inline-flex items-center justify-center gap-xs w-11 h-11 lg:w-auto lg:h-auto lg:px-lg lg:py-md rounded-full border font-label text-label-md pill-interactive ${
                usedPowerups.includes("50_50")
                  ? "bg-canvas-bg border-outline-subtle text-text-secondary/40 cursor-not-allowed"
                  : "bg-gradient-to-r from-card-surface to-slate-deep/50 border-slate-mid/40 text-on-card-surface hover:border-acid-yellow/60"
              }`}
            >
              <span className="hidden lg:inline material-symbols-outlined text-acid-yellow text-title-md">
                filter_2
              </span>
              <span>50/50</span>
            </button>

            <button
              type="button"
              disabled={usedPowerups.includes("hint") || Boolean(feedback)}
              onClick={() => handleUsePowerup("hint")}
              title="Show grammar/listening hint (once per quest)"
              className={`inline-flex items-center justify-center gap-xs w-11 h-11 lg:w-auto lg:h-auto lg:px-lg lg:py-md rounded-full border font-label text-label-md pill-interactive ${
                usedPowerups.includes("hint")
                  ? "bg-canvas-bg border-outline-subtle text-text-secondary/40 cursor-not-allowed"
                  : "bg-gradient-to-r from-card-surface to-slate-deep/50 border-slate-mid/40 text-on-card-surface hover:border-acid-yellow/60"
              }`}
            >
              <span className="material-symbols-outlined text-acid-yellow text-title-md">
                lightbulb
              </span>
              <span className="hidden lg:inline">Hint</span>
            </button>
          </div>

          {/* Desktop Sleek Floating Feedback Toast */}
          {feedback && (
            <div
              role="status"
              className={`hidden lg:flex items-center gap-md px-xl py-md rounded-full border shadow-[0_8px_24px_rgba(0,0,0,0.3)] max-w-xl animate-bubble-pop ${
                feedback.is_correct
                  ? "bg-gradient-to-r from-sync-green-tint/90 via-card-surface to-slate-deep/60 border-sync-green/70"
                  : "bg-gradient-to-r from-error-tint/90 via-card-surface to-berry/40 border-berry-soft"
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
            className="flex-1 lg:flex-none px-xl lg:px-3xl py-md lg:py-lg rounded-full bg-gradient-to-r from-berry via-berry-soft to-slate-deep text-on-berry border border-acid-yellow/40 shadow-[0_8px_24px_rgba(150,41,28,0.45)] font-label text-label-lg disabled:opacity-50 pill-interactive"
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
