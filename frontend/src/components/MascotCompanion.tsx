"use client";

import React, { useState } from "react";
import {
  getCharacterMeta,
  MascotCharacter,
  MascotMood,
  resolveMascotSprite,
  useMascot,
} from "@/context/MascotContext";

export function MascotAvatar({
  characterOverride,
  moodOverride,
  size = "md",
  onClick,
  className = "",
  showSecondaryInDuo = true,
}: {
  characterOverride?: MascotCharacter;
  moodOverride?: MascotMood;
  size?: "sm" | "md" | "lg" | "xl";
  onClick?: () => void;
  className?: string;
  showSecondaryInDuo?: boolean;
}) {
  const { character, mood, burstKey, particles, triggerCheer } = useMascot();
  const [hovered, setHovered] = useState(false);

  const activeChar = characterOverride ?? character;
  const activeMood: MascotMood =
    moodOverride ?? (hovered && mood === "idle" ? "happy" : mood);

  const sizeMap = {
    sm: "w-14 h-14",
    md: "w-20 h-20",
    lg: "w-28 h-28",
    xl: "w-36 h-36",
  };
  const secondarySizeMap = {
    sm: "w-10 h-10 -ml-4",
    md: "w-14 h-14 -ml-5",
    lg: "w-20 h-20 -ml-7",
    xl: "w-28 h-28 -ml-9",
  };

  const motionClass =
    activeMood === "happy"
      ? "animate-mascot-cheer"
      : activeMood === "shocked"
      ? "animate-mascot-shock"
      : hovered
      ? "animate-mascot-wiggle"
      : "animate-mascot-float";

  const primaryType = activeChar === "chibi" ? "chibi" : "bear";
  const primarySrc = resolveMascotSprite(primaryType, activeMood);
  const secondarySrc = resolveMascotSprite("chibi", activeMood);

  return (
    <button
      type="button"
      onClick={onClick ?? triggerCheer}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label="Interact with LingoLab Mascot"
      className={`relative inline-flex items-end justify-center select-none mascot-stage focus:outline-none group ${className}`}
    >
      {/* Floating Motivational Sparkles on Click / Cheer */}
      {particles.map((p) => (
        <span
          key={p.id}
          style={{ left: `calc(50% + ${p.offsetX}px)` }}
          className="pointer-events-none absolute -top-4 -translate-x-1/2 z-30 px-sm py-0.5 rounded-full bg-acid-yellow text-on-acid-yellow font-label text-label-sm shadow-[0_6px_16px_rgba(252,232,184,0.4)] whitespace-nowrap animate-spark-rise"
        >
          {p.label}
        </span>
      ))}

      {/* Soft warm ambient glow behind mascot on hover */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-1 rounded-full bg-acid-yellow/15 blur-xl opacity-60 group-hover:opacity-100 group-hover:bg-acid-yellow/30 transition-all duration-300"
      />

      <div
        key={`${burstKey}-${activeMood}`}
        className={`relative z-10 flex items-end ${motionClass}`}
      >
        <img
          src={primarySrc}
          alt="LingoLab Bear Mascot"
          className={`${sizeMap[size]} object-contain pointer-events-none`}
        />
        {activeChar === "duo" && showSecondaryInDuo && (
          <img
            src={secondarySrc}
            alt="LingoLab Chibi Mascot"
            className={`${secondarySizeMap[size]} object-contain pointer-events-none transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1`}
          />
        )}
      </div>
    </button>
  );
}

export function MascotModelSheetModal() {
  const {
    showSheetModal,
    setShowSheetModal,
    character,
    setCharacter,
  } = useMascot();

  if (!showSheetModal) return null;

  const options: {
    id: MascotCharacter;
    title: string;
    desc: string;
    preview: string;
  }[] = [
    {
      id: "duo",
      title: "คู่หู Barnaby & Sprout (Duo)",
      desc: "แท็กทีมทั้งพี่หมีติวเตอร์และน้องต้นกล้า ช่วยทั้งทริคสอบและเชียร์อัปกำลังใจ",
      preview: "/mascots/bear-happy.png",
    },
    {
      id: "bear",
      title: "พี่หมี Barnaby (Bear Tutor)",
      desc: "อบอุ่น สุขุม แม่นโครงสร้าง Grammar, Reading และเทคนิคตัดช้อยส์ TOEIC",
      preview: "/mascots/bear-thinking.png",
    },
    {
      id: "chibi",
      title: "น้อง Sprout (Chibi Buddy)",
      desc: "สดใส พลังบวกเต็มร้อย คอยลุ้น Combo และกระโดดดีใจทุกครั้งที่ตอบถูก",
      preview: "/mascots/chibi-happy.png",
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="LingoLab Mascot Companion Selector"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm p-lg flex items-center justify-center"
      onClick={() => setShowSheetModal(false)}
    >
      <div
        className="bg-card-surface border border-outline-subtle text-on-card-surface rounded-2xl max-w-3xl w-full p-xl lg:p-2xl shadow-[0_24px_64px_rgba(0,0,0,0.6)] flex flex-col gap-lg max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-md">
          <div>
            <span className="px-md py-xs rounded-full bg-berry text-on-berry font-label text-label-sm uppercase tracking-wider">
              Study Companions
            </span>
            <h2 className="font-headline text-headline-md mt-xs">
              เลือกคู่หูมาสคอตประจำตัวคุณ
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowSheetModal(false)}
            aria-label="Close modal"
            className="w-10 h-10 rounded-full bg-canvas-bg border border-outline-subtle text-on-card-surface flex items-center justify-center pill-interactive hover:border-acid-yellow/50"
          >
            <span className="material-symbols-outlined text-title-md">
              close
            </span>
          </button>
        </div>

        {/* Character Picker Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-md">
          {options.map((opt) => {
            const selected = character === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCharacter(opt.id)}
                className={`text-left rounded-xl p-lg border-2 flex flex-col items-center text-center gap-sm bento-card-hover ${
                  selected
                    ? "bg-gradient-to-br from-olive-dark-start to-olive-dark-end border-acid-yellow text-on-matte-black"
                    : "bg-canvas-bg border-outline-subtle text-on-card-surface hover:border-slate-mid"
                }`}
              >
                <img
                  src={opt.preview}
                  alt={opt.title}
                  className="w-20 h-20 object-contain animate-mascot-float"
                />
                <p className="font-title text-label-lg">{opt.title}</p>
                <p
                  className={`text-label-md ${
                    selected ? "text-dark-muted" : "text-text-secondary"
                  }`}
                >
                  {opt.desc}
                </p>
                <span
                  className={`mt-auto px-md py-xs rounded-full font-label text-label-sm ${
                    selected
                      ? "bg-acid-yellow text-on-acid-yellow"
                      : "bg-card-surface text-text-secondary"
                  }`}
                >
                  {selected ? "กำลังใช้งานอยู่" : "เลือกคู่หูนี้"}
                </span>
              </button>
            );
          })}
        </div>

        {/* Official Turnaround Model Sheet Showcase */}
        <div className="rounded-xl overflow-hidden border border-outline-subtle bg-canvas-bg p-sm flex flex-col gap-sm">
          <div className="flex items-center justify-between px-sm pt-xs">
            <span className="font-label text-label-md text-acid-yellow">
              Mascot Character Model Sheet (แผ่นแสดงแบบมาสคอต LingoLab)
            </span>
            <span className="text-label-sm text-text-secondary">
              Front • Left • Right • Back
            </span>
          </div>
          <img
            src="/mascots/model-mascot.jpg"
            alt="LingoLab Mascot Character Model Sheet"
            className="w-full rounded-lg object-cover"
          />
        </div>
      </div>
    </div>
  );
}

export function FloatingMascotDock({
  skillContext = "all",
}: {
  skillContext?: string;
}) {
  const {
    character,
    message,
    subLabel,
    cheerCount,
    dockMinimized,
    setDockMinimized,
    setShowSheetModal,
    triggerCheer,
    triggerExamTip,
    cycleCharacter,
  } = useMascot();

  const meta = getCharacterMeta(character);

  if (dockMinimized) {
    return (
      <div className="fixed bottom-24 lg:bottom-6 right-4 lg:right-6 z-40">
        <button
          type="button"
          onClick={() => setDockMinimized(false)}
          title="เรียกคู่หูมาสคอตกลับมา"
          className="group flex items-center gap-xs pl-xs pr-md py-xs rounded-full bg-gradient-to-r from-olive-dark-start to-berry border border-acid-yellow/50 text-on-matte-black shadow-[0_12px_28px_rgba(0,0,0,0.45)] pill-interactive"
        >
          <img
            src={
              character === "chibi"
                ? "/mascots/chibi-idle.png"
                : "/mascots/bear-idle.png"
            }
            alt={meta.name}
            className="w-10 h-10 object-contain group-hover:animate-mascot-wiggle"
          />
          <span className="font-label text-label-md text-acid-yellow">
            คู่หูติว
          </span>
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Mascot Study Assistant"
      className="fixed bottom-24 lg:bottom-6 right-4 lg:right-6 z-40 flex flex-col items-end gap-xs max-w-[310px] sm:max-w-[340px] pointer-events-none"
    >
      {/* Speech Bubble Card */}
      <div className="pointer-events-auto bg-card-surface/95 backdrop-blur-md border border-slate-mid/45 text-on-card-surface rounded-2xl p-md shadow-[0_16px_38px_rgba(0,0,0,0.48)] flex flex-col gap-sm animate-bubble-pop hover:border-acid-yellow/55 transition-colors duration-200">
        <div className="flex items-center justify-between gap-sm">
          <div className="flex items-center gap-xs">
            <span className="px-sm py-0.5 rounded-full bg-matte-black text-acid-yellow font-label text-label-sm">
              {meta.name}
            </span>
            <span className="text-label-sm text-text-secondary">
              • {subLabel}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowSheetModal(true)}
              title="เลือกตัวละคร & ดูใบโมเดล"
              className="w-6 h-6 rounded-full bg-canvas-bg text-text-secondary hover:text-acid-yellow flex items-center justify-center transition-colors"
            >
              <span className="material-symbols-outlined text-[15px]">
                palette
              </span>
            </button>
            <button
              type="button"
              onClick={() => setDockMinimized(true)}
              title="ย่อหน้าต่างคู่หู"
              className="w-6 h-6 rounded-full bg-canvas-bg text-text-secondary hover:text-on-card-surface flex items-center justify-center transition-colors"
            >
              <span className="material-symbols-outlined text-[15px]">
                expand_more
              </span>
            </button>
          </div>
        </div>

        <p className="text-body-sm text-on-card-surface leading-relaxed">
          {message}
        </p>

        {/* Interactive Action Pills */}
        <div className="flex flex-wrap items-center gap-xs pt-0.5">
          <button
            type="button"
            onClick={triggerCheer}
            className="inline-flex items-center gap-1 px-md py-1 rounded-full bg-berry text-on-berry font-label text-label-sm pill-interactive hover:bg-berry-soft shadow-[0_4px_12px_rgba(150,41,28,0.4)]"
          >
            <span className="material-symbols-outlined icon-filled text-[14px] text-acid-yellow">
              favorite
            </span>
            <span>ขอกำลังใจ ({cheerCount})</span>
          </button>

          <button
            type="button"
            onClick={() => triggerExamTip(skillContext)}
            className="inline-flex items-center gap-1 px-md py-1 rounded-full bg-matte-black text-acid-yellow font-label text-label-sm pill-interactive hover:bg-slate-mid/40"
          >
            <span className="material-symbols-outlined icon-filled text-[14px]">
              lightbulb
            </span>
            <span>ทริคสอบ</span>
          </button>

          <button
            type="button"
            onClick={cycleCharacter}
            className="inline-flex items-center gap-1 px-sm py-1 rounded-full bg-canvas-bg border border-outline-subtle text-text-secondary hover:text-on-card-surface hover:border-acid-yellow/40 font-label text-label-sm pill-interactive"
          >
            <span className="material-symbols-outlined text-[14px]">
              swap_horiz
            </span>
            <span>สลับคู่หู</span>
          </button>
        </div>
      </div>

      {/* Animated Mascot Character Figure */}
      <div className="pointer-events-auto pr-2">
        <MascotAvatar size="md" />
      </div>
    </aside>
  );
}
