"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ActiveSessionSummary, apiFetch, UserProfile } from "@/lib/api";
import { useSync } from "@/context/SyncContext";
import { MascotMood, useMascot } from "@/context/MascotContext";

interface AuthApiResponse {
  token: string;
  user: UserProfile;
  active_session: ActiveSessionSummary | null;
  db_mode: string;
}

export default function LoginPage() {
  const router = useRouter();
  const { setAuthData } = useSync();
  const { setShowSheetModal } = useMascot();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("alex.chen@university.edu");
  const [password, setPassword] = useState("password123");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [heroMood, setHeroMood] = useState<MascotMood>("idle");
  const [heroSpeech, setHeroSpeech] = useState<string>(
    "สวัสดี! พี่หมี Barnaby กับน้อง Sprout รอช่วยติว TOEIC & Exit Exam อยู่นะ!"
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    setHeroMood("happy");
    setHeroSpeech("กำลังซิงก์โปรไฟล์เรียนข้ามอุปกรณ์... เตรียมลุยเลย!");
    try {
      const endpoint =
        mode === "signup" ? "/api/auth/register" : "/api/auth/login";
      const body =
        mode === "signup"
          ? { email, password, display_name: displayName || undefined }
          : { email, password };

      const data = await apiFetch<AuthApiResponse>(endpoint, {
        method: "POST",
        body: JSON.stringify(body),
      });
      setAuthData(data.token, data.user, data.active_session, data.db_mode);
      router.push("/home");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Authentication failed");
      setHeroMood("encourage");
      setHeroSpeech("อุ๊ย! เช็กอีเมลหรือรหัสผ่านอีกทีนะ หรือกดปุ่ม Fill Demo Account ได้เลย!");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setLoading(true);
    setHeroMood("happy");
    setHeroSpeech("เย้! เข้าสู่ระบบแบบด่วนด้วย Google ไปเก็บ XP กันเลย!");
    try {
      const data = await apiFetch<AuthApiResponse>("/api/auth/google", {
        method: "POST",
        body: JSON.stringify({
          email: "alex.chen@university.edu",
          display_name: "Alex Chen",
        }),
      });
      setAuthData(data.token, data.user, data.active_session, data.db_mode);
      router.push("/home");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Google Sign-In failed");
      setHeroMood("encourage");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen w-full p-lg lg:p-2xl flex flex-col lg:flex-row items-stretch justify-center">
      <div className="w-full max-w-[1392px] flex flex-col lg:grid lg:grid-cols-12 gap-lg lg:gap-xl items-stretch">
        {/* Mobile Compact Top Brand Banner (< lg) */}
        <section className="lg:hidden bg-matte-black text-on-matte-black rounded-2xl p-xl relative overflow-hidden flex flex-col justify-between min-h-[220px] border border-outline-subtle/60">
          <img
            src="/images/winter-hero.png"
            alt="Snowy mountain sunrise study backdrop"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-65"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-matte-black/95 via-matte-black/80 to-matte-black/45" />

          <div className="relative z-10 flex items-center justify-between gap-sm">
            <div className="flex items-center gap-sm">
              <div className="w-9 h-9 rounded-full bg-acid-yellow text-on-acid-yellow flex items-center justify-center">
                <span className="material-symbols-outlined icon-filled text-title-lg">
                  bolt
                </span>
              </div>
              <span className="font-headline text-title-md text-on-matte-black">
                LingoLab
              </span>
            </div>
            <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-matte-black/80 border border-white/15 text-on-matte-black">
              <span className="w-2 h-2 rounded-full bg-sync-green animate-pulse" />
              <span className="font-label text-label-md">Cross-Device Sync</span>
            </span>
          </div>

          <div className="relative z-10 flex items-end justify-between gap-md mt-lg">
            <div className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-acid-yellow">
                TOEIC &amp; Exit Exam
              </span>
              <h1 className="font-headline text-display-lg-mobile text-on-matte-black">
                Level Up Daily.
              </h1>
            </div>
            <div className="flex items-end -space-x-3 shrink-0">
              <img
                src="/mascots/bear-happy.png"
                alt="Bear Mascot"
                className="w-16 h-16 object-contain animate-mascot-float"
              />
              <img
                src="/mascots/chibi-happy.png"
                alt="Chibi Mascot"
                className="w-14 h-14 object-contain animate-mascot-float"
              />
            </div>
          </div>
        </section>

        {/* Desktop Left 60%: Dark Visual Arena Card with Snowy Mountain Backdrop & Duo Mascots (lg+) */}
        <section className="hidden lg:flex lg:col-span-7 bg-matte-black text-on-matte-black rounded-2xl relative overflow-hidden p-3xl flex-col justify-between min-h-[780px] border border-slate-mid/35 shadow-[0_20px_48px_rgba(0,0,0,0.4)] sheen-hover">
          <img
            src="/images/winter-hero.png"
            alt="Snowy mountain sunrise study backdrop"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-75 transition-transform duration-700 hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-matte-black via-matte-black/45 to-matte-black/50" />

          {/* Top Floating Glassmorphic Pills */}
          <div className="relative z-10 flex flex-wrap items-center gap-md">
            <span className="inline-flex items-center gap-sm px-lg py-sm rounded-full bg-matte-black/75 backdrop-blur-md border border-white/15 text-on-matte-black pill-interactive">
              <span className="w-2.5 h-2.5 rounded-full bg-sync-green animate-pulse" />
              <span className="font-label text-label-md">
                Cross-Device Time Sync
              </span>
            </span>
            <span className="inline-flex items-center gap-sm px-lg py-sm rounded-full bg-matte-black/75 backdrop-blur-md border border-white/15 text-on-matte-black pill-interactive">
              <span className="material-symbols-outlined icon-filled text-acid-yellow text-body-md">
                bolt
              </span>
              <span className="font-label text-label-md">
                TOEIC &amp; Exit Exam
              </span>
            </span>
            <span className="inline-flex items-center gap-sm px-lg py-sm rounded-full bg-acid-yellow text-on-acid-yellow pill-interactive shadow-[0_6px_18px_rgba(252,232,184,0.28)]">
              <span className="material-symbols-outlined icon-filled text-body-md">
                trending_up
              </span>
              <span className="font-label text-label-md">Level Up Daily</span>
            </span>
          </div>

          {/* Center Interactive Duo Mascot Stage */}
          <div className="relative z-10 my-auto flex flex-col items-start gap-md">
            <div className="bg-canvas-bg/85 backdrop-blur-md border border-acid-yellow/45 rounded-2xl px-xl py-md max-w-md shadow-[0_12px_28px_rgba(0,0,0,0.35)] animate-bubble-pop">
              <div className="flex items-center gap-xs mb-1">
                <span className="px-sm py-0.5 rounded-full bg-berry text-on-berry font-label text-label-sm">
                  Study Buddies
                </span>
                <button
                  type="button"
                  onClick={() => setShowSheetModal(true)}
                  className="text-label-sm text-acid-yellow hover:underline font-label"
                >
                  ดูใบโมเดลตัวละคร →
                </button>
              </div>
              <p className="text-body-md text-on-card-surface">{heroSpeech}</p>
            </div>

            <div className="flex items-end gap-sm pl-sm">
              <button
                type="button"
                onClick={() => {
                  setHeroMood("happy");
                  setHeroSpeech(
                    "พี่หมี Barnaby: พร้อมช่วยวิเคราะห์จุดอ่อนทั้ง Listening, Reading, Grammar และ Writing เลย!"
                  );
                }}
                onMouseEnter={() => {
                  setHeroMood("encourage");
                  setHeroSpeech(
                    "พี่หมี Barnaby: คลิกที่ตัวพี่หมีหรือน้อง Sprout ได้ตลอดเวลาที่ต้องการกำลังใจนะ!"
                  );
                }}
                className="mascot-stage focus:outline-none"
                title="พี่หมี Barnaby"
              >
                <img
                  src={
                    heroMood === "happy"
                      ? "/mascots/bear-happy.png"
                      : heroMood === "thinking"
                      ? "/mascots/bear-thinking.png"
                      : heroMood === "encourage"
                      ? "/mascots/bear-encourage.png"
                      : "/mascots/bear-idle.png"
                  }
                  alt="Bear Mascot Barnaby"
                  className="w-36 h-36 object-contain animate-mascot-float"
                />
              </button>

              <button
                type="button"
                onClick={() => {
                  setHeroMood("happy");
                  setHeroSpeech(
                    "น้อง Sprout: เย้! ล็อกอินแล้วไปลุย Boss Quest เก็บ 2x XP ด้วยกันนะ!"
                  );
                }}
                onMouseEnter={() => {
                  setHeroMood("happy");
                  setHeroSpeech(
                    "น้อง Sprout: ซ้อมบนคอมต่อบนมือถือได้ทันที เวลาเรียนซิงก์ให้ครบทุกวินาที!"
                  );
                }}
                className="mascot-stage focus:outline-none -ml-4"
                title="น้อง Sprout"
              >
                <img
                  src={
                    heroMood === "happy"
                      ? "/mascots/chibi-happy.png"
                      : heroMood === "thinking"
                      ? "/mascots/chibi-thinking.png"
                      : "/mascots/chibi-idle.png"
                  }
                  alt="Chibi Mascot Sprout"
                  className="w-32 h-32 object-contain animate-mascot-float"
                />
              </button>
            </div>
          </div>

          {/* Bottom Copy & Live Sync Preview */}
          <div className="relative z-10 flex flex-col gap-lg max-w-xl">
            <div className="inline-flex items-center gap-md self-start px-lg py-sm rounded-full bg-matte-black/75 backdrop-blur-md border border-white/15">
              <span className="material-symbols-outlined text-acid-yellow text-title-md">
                devices
              </span>
              <span className="text-body-sm text-on-matte-black tabular-nums">
                Desktop 14h + Mobile 10h 15m synced seamlessly
              </span>
            </div>
            <h1 className="font-headline text-display-lg text-on-matte-black text-balance">
              Turn every study minute into exam mastery.
            </h1>
            <p className="text-body-md text-dark-muted">
              Train Listening, Reading, Grammar, and Writing for TOEIC and
              University Exit Exams with real-time progress synced across your
              laptop and phone.
            </p>
          </div>
        </section>

        {/* Right 40% (Desktop) / Main Card (Mobile): Dark Slate Card */}
        <section className="lg:col-span-5 bg-card-surface border border-outline-subtle/70 text-on-card-surface rounded-2xl p-2xl lg:p-4xl shadow-[0_16px_40px_rgba(0,0,0,0.35)] flex flex-col justify-between flex-1">
          {/* Desktop Brand Mark */}
          <div className="hidden lg:flex items-center justify-between">
            <div className="flex items-center gap-md">
              <div className="w-11 h-11 rounded-full bg-acid-yellow text-on-acid-yellow flex items-center justify-center pill-interactive">
                <span className="material-symbols-outlined icon-filled text-headline-md">
                  bolt
                </span>
              </div>
              <span className="font-headline text-title-lg">LingoLab</span>
            </div>
            <span className="px-md py-xs rounded-full bg-canvas-bg border border-outline-subtle text-text-secondary font-label text-label-md">
              v2.5 Mascot Edition
            </span>
          </div>

          {/* Form Area */}
          <div className="flex flex-col gap-xl lg:gap-2xl my-auto py-md lg:py-2xl">
            <div className="flex items-center justify-between gap-md">
              <div className="flex flex-col gap-xs lg:gap-sm">
                <h2 className="font-headline text-headline-md lg:text-headline-lg text-on-card-surface">
                  {mode === "signin" ? "Welcome Back" : "Join LingoLab"}
                </h2>
                <p className="text-body-sm lg:text-body-md text-text-secondary">
                  {mode === "signin"
                    ? "Continue your TOEIC & Exit Exam streak right where you left off."
                    : "Create an account to sync study time across Desktop & Mobile."}
                </p>
              </div>
              <img
                src={
                  mode === "signin"
                    ? "/mascots/bear-idle.png"
                    : "/mascots/chibi-happy.png"
                }
                alt="Form Mascot Buddy"
                onClick={() => setShowSheetModal(true)}
                title="คลิกเพื่อดูแผ่นแสดงแบบมาสคอต"
                className="hidden sm:block w-16 h-16 object-contain shrink-0 cursor-pointer mascot-stage"
              />
            </div>

            {/* Sign In / Sign Up Toggle */}
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 gap-xs p-xs rounded-full bg-canvas-bg border border-outline-subtle/60"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signin"}
                onClick={() => {
                  setMode("signin");
                  setErrorMsg(null);
                  setHeroMood("idle");
                  setHeroSpeech(
                    "ยินดีต้อนรับกลับมา! มาต่อ Daily Streak ของวันนี้กันเลย!"
                  );
                }}
                className={
                  mode === "signin"
                    ? "py-sm px-lg rounded-full bg-matte-black text-on-matte-black font-label text-label-md lg:text-label-lg transition-all duration-state-change shadow-[0_4px_12px_rgba(24,79,97,0.4)]"
                    : "py-sm px-lg rounded-full bg-transparent text-text-secondary hover:text-on-card-surface font-label text-label-md lg:text-label-lg transition-colors duration-state-change"
                }
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                onClick={() => {
                  setMode("signup");
                  setErrorMsg(null);
                  setHeroMood("happy");
                  setHeroSpeech(
                    "เย้! สมาชิกใหม่มาแล้ว สร้างบัญชีปุ๊บ ซิงก์เวลาเรียนได้ทั้งคอมและมือถือเลย!"
                  );
                }}
                className={
                  mode === "signup"
                    ? "py-sm px-lg rounded-full bg-matte-black text-on-matte-black font-label text-label-md lg:text-label-lg transition-all duration-state-change shadow-[0_4px_12px_rgba(24,79,97,0.4)]"
                    : "py-sm px-lg rounded-full bg-transparent text-text-secondary hover:text-on-card-surface font-label text-label-md lg:text-label-lg transition-colors duration-state-change"
                }
              >
                Sign Up
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="px-lg py-md rounded-xl bg-error-tint border border-berry text-on-error-tint text-body-sm font-label"
              >
                {errorMsg}
              </div>
            )}

            {/* Inputs */}
            <form className="flex flex-col gap-lg" onSubmit={handleSubmit}>
              {mode === "signup" && (
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md text-on-card-surface pl-lg">
                    Display Name
                  </span>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    onFocus={() => {
                      setHeroMood("happy");
                      setHeroSpeech("ตั้งชื่อเท่ๆ เลย เดี๋ยวพี่หมีจำชื่อไว้เรียกเชียร์!");
                    }}
                    placeholder="Alex Chen"
                    className="w-full rounded-full bg-canvas-bg border border-outline-subtle px-xl py-md text-body-md text-on-card-surface placeholder:text-text-secondary/70 hover:border-slate-mid focus:border-acid-yellow focus:outline-none transition-colors"
                  />
                </label>
              )}

              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md text-on-card-surface pl-lg">
                  Email
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onFocus={() => {
                    setHeroMood("idle");
                    setHeroSpeech("ใช้อีเมลมหาวิทยาลัยหรือบัญชี Demo ทดสอบระบบซิงก์ได้เลย!");
                  }}
                  placeholder="you@university.edu"
                  className="w-full rounded-full bg-canvas-bg border border-outline-subtle px-xl py-md text-body-md text-on-card-surface placeholder:text-text-secondary/70 hover:border-slate-mid focus:border-acid-yellow focus:outline-none transition-colors"
                />
              </label>

              <label className="flex flex-col gap-xs">
                <div className="flex items-center justify-between px-lg">
                  <span className="font-label text-label-md text-on-card-surface">
                    Password
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail("alex.chen@university.edu");
                      setPassword("password123");
                      setHeroMood("happy");
                      setHeroSpeech(
                        "กรอกบัญชี Demo ของ Alex Chen (Lv.14) ให้เรียบร้อย กด Sign In ได้เลย!"
                      );
                    }}
                    className="font-label text-label-md text-acid-yellow hover:underline"
                  >
                    Fill Demo Account
                  </button>
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => {
                    setHeroMood("thinking");
                    setHeroSpeech("จุ๊ๆ พี่หมีช่วยบังรหัสผ่านให้ปลอดภัยแล้ว!");
                  }}
                  placeholder="Enter your password"
                  className="w-full rounded-full bg-canvas-bg border border-outline-subtle px-xl py-md text-body-md text-on-card-surface placeholder:text-text-secondary/70 hover:border-slate-mid focus:border-acid-yellow focus:outline-none transition-colors"
                />
              </label>

              <button
                type="submit"
                disabled={loading}
                onMouseEnter={() => {
                  setHeroMood("happy");
                  setHeroSpeech("พร้อมแล้ว! กดเข้าห้องแล็บไปเก็บ XP กันเลย!");
                }}
                className="w-full mt-xs py-md lg:py-lg px-2xl rounded-full bg-gradient-to-r from-berry via-berry-soft to-slate-deep text-on-berry border border-acid-yellow/35 shadow-[0_8px_24px_rgba(150,41,28,0.4)] font-label disabled:opacity-60 pill-interactive flex items-center justify-center gap-sm"
              >
                <span className="font-label text-label-lg">
                  {loading
                    ? "Syncing Profile..."
                    : mode === "signin"
                    ? "Sign In"
                    : "Create Account"}
                </span>
                <span className="material-symbols-outlined text-title-md">
                  arrow_forward
                </span>
              </button>
            </form>

            <div className="flex items-center gap-md">
              <div className="h-px flex-1 bg-outline-subtle" />
              <span className="font-label text-label-md text-text-secondary">
                or
              </span>
              <div className="h-px flex-1 bg-outline-subtle" />
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleLogin}
              className="w-full py-md px-2xl rounded-full bg-canvas-bg text-on-card-surface border border-outline-subtle font-label hover:border-acid-yellow/50 hover:bg-neutral-subtle/60 disabled:opacity-60 pill-interactive flex items-center justify-center gap-md"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span className="font-label text-label-lg">
                Continue with Google
              </span>
            </button>
          </div>

          {/* Footer */}
          <p className="text-body-sm text-text-secondary text-center">
            Listening • Reading • Grammar • Writing — Synced 24/7
          </p>
        </section>
      </div>
    </main>
  );
}
