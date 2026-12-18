"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export type MascotCharacter = "bear" | "chibi" | "duo";
export type MascotMood =
  | "idle"
  | "happy"
  | "encourage"
  | "thinking"
  | "shocked";

export interface SparkParticle {
  id: number;
  label: string;
  offsetX: number;
}

interface MascotContextValue {
  character: MascotCharacter;
  mood: MascotMood;
  message: string;
  subLabel: string;
  cheerCount: number;
  burstKey: number;
  particles: SparkParticle[];
  dockMinimized: boolean;
  showSheetModal: boolean;
  setCharacter: (char: MascotCharacter) => void;
  cycleCharacter: () => void;
  setDockMinimized: (min: boolean) => void;
  setShowSheetModal: (show: boolean) => void;
  reactMascot: (
    mood: MascotMood,
    message: string,
    opts?: { subLabel?: string; burst?: boolean; holdMs?: number }
  ) => void;
  triggerCheer: () => void;
  triggerExamTip: (skillHint?: string) => void;
}

const CHEER_MESSAGES: { mood: MascotMood; text: string; tag: string }[] = [
  {
    mood: "happy",
    text: "เก่งมากเลย! สะสมเวลาเรียนวันละนิด คะแนน TOEIC 750+ อยู่ไม่ไกลแล้ว!",
    tag: "Motivation Boost",
  },
  {
    mood: "encourage",
    text: "สู้นะ! ผิดในห้องแล็บวันนี้ ดีกว่าพลาดในห้องสอบจริง พี่หมีอยู่ข้างๆ เสมอ!",
    tag: "Keep Going",
  },
  {
    mood: "happy",
    text: "โฟกัสดีมาก! ระบบซิงก์เวลาเรียนให้เรียลไทม์ทั้งคอมและมือถือเลยนะ!",
    tag: "Live Sync Cheer",
  },
  {
    mood: "encourage",
    text: "พักหายใจลึกๆ 1 วิ แล้วลุยต่อ! ทุกข้อที่ทำคือ XP ที่พาเราอัปเลเวล!",
    tag: "Energy Recharge",
  },
  {
    mood: "happy",
    text: "ไฟลุกสุดๆ! รักษา Daily Streak ไว้นะ คู่หูพร้อมเชียร์เต็มที่!",
    tag: "Streak Power",
  },
];

const EXAM_TIPS: Record<string, string[]> = {
  listening: [
    "ทริค Part 2: จับคำแรกให้แม่น (Where / When / Who) แล้วตัดตัวเลือกที่ตอบ Yes/No ทิ้งทันที!",
    "ทริค Listening: กดปรับความเร็วเสียง 1.25x ตอนซ้อม จะช่วยให้ฟังเสียงสอบจริงชัดและทันขึ้นมาก!",
  ],
  reading: [
    "ทริค Part 7: อ่านคำถามก่อนสแกนบทความ มองหาวันที่ ชื่อเฉพาะ และคำเชื่อมอย่าง however!",
    "ทริค Reading: อย่าแปลทุกคำ ให้จับคู่ Keyword ในโจทย์กับ Synonym ในย่อหน้า!",
  ],
  grammar: [
    "ทริค Part 5: ดูคำข้างหน้า-ข้างหลังช่องว่างก่อนเสมอ ถ้าเจอ insist / suggest that ตามด้วย V.infinitive (be)!",
    "ทริค Grammar: เช็ก Part of Speech จากคำลงท้าย (-tion = Noun, -ly = Adverb, -ive = Adjective) ประหยัดเวลาได้ครึ่งหนึ่ง!",
  ],
  writing: [
    "ทริค Exit Writing: เช็ก Subject-Verb Agreement และเชื่อมประโยคด้วย Although / Consequently ให้ลื่นไหล!",
    "ทริค Clauses: ระวัง Comma Splice! ห้ามเอาลูกน้ำคั่น 2 ประโยคสมบูรณ์โดยไม่มีคำเชื่อมเด็ดขาด!",
  ],
  all: [
    "ทริคอัปคะแนนไว: กดโหมด Weakest Skill วันละ 5 นาที จะดึงคะแนนรวมขึ้นไวกว่าทำแต่พาร์ทที่ถนัด!",
    "ทริค Arena: ถ้าลังเลในข้อสอบยาก ใช้ตัวช่วย 50/50 ตัดช้อยส์หลอกออกก่อนตัดสินใจ!",
  ],
};

const SPARK_LABELS = [
  "+กำลังใจ!",
  "Fighting!",
  "+Focus!",
  "เก่งมาก!",
  "Level Up!",
  "ลุยเลย!",
];

export function resolveMascotSprite(
  char: "bear" | "chibi",
  mood: MascotMood
): string {
  if (char === "bear") {
    switch (mood) {
      case "happy":
        return "/mascots/bear-happy.png";
      case "encourage":
        return "/mascots/bear-encourage.png";
      case "thinking":
        return "/mascots/bear-thinking.png";
      case "shocked":
        return "/mascots/bear-encourage.png";
      default:
        return "/mascots/bear-idle.png";
    }
  } else {
    switch (mood) {
      case "happy":
      case "encourage":
        return "/mascots/chibi-happy.png";
      case "thinking":
        return "/mascots/chibi-thinking.png";
      case "shocked":
        return "/mascots/chibi-shocked.png";
      default:
        return "/mascots/chibi-idle.png";
    }
  }
}

export function getCharacterMeta(char: MascotCharacter) {
  if (char === "bear") {
    return {
      name: "พี่หมี Barnaby",
      role: "Academic Tutor",
      primary: "bear" as const,
    };
  }
  if (char === "chibi") {
    return {
      name: "น้อง Sprout",
      role: "Study Buddy",
      primary: "chibi" as const,
    };
  }
  return {
    name: "Barnaby & Sprout",
    role: "Duo Study Team",
    primary: "bear" as const,
  };
}

const MascotContext = createContext<MascotContextValue | undefined>(undefined);

export function MascotProvider({ children }: { children: React.ReactNode }) {
  const [character, setCharacterState] = useState<MascotCharacter>("duo");
  const [mood, setMood] = useState<MascotMood>("idle");
  const [message, setMessage] = useState<string>(
    "สวัสดี! วันนี้อยากซ้อมพาร์ทไหน เอาเมาส์ชี้หรือคลิกที่พวกเราเพื่อขอกำลังใจได้เลยนะ!"
  );
  const [subLabel, setSubLabel] = useState<string>("LingoLab Companion");
  const [cheerCount, setCheerCount] = useState<number>(12);
  const [burstKey, setBurstKey] = useState<number>(0);
  const [particles, setParticles] = useState<SparkParticle[]>([]);
  const [dockMinimized, setDockMinimized] = useState<boolean>(false);
  const [showSheetModal, setShowSheetModal] = useState<boolean>(false);

  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cheerIdxRef = useRef<number>(0);
  const tipIdxRef = useRef<number>(0);

  useEffect(() => {
    const savedChar = window.localStorage.getItem("lingolab_mascot_char");
    if (savedChar === "bear" || savedChar === "chibi" || savedChar === "duo") {
      setCharacterState(savedChar);
    }
    const savedCheers = window.localStorage.getItem("lingolab_cheer_count");
    if (savedCheers && !Number.isNaN(Number(savedCheers))) {
      setCheerCount(Number(savedCheers));
    }
  }, []);

  const spawnParticles = useCallback((customLabel?: string) => {
    const now = Date.now();
    const label =
      customLabel ||
      SPARK_LABELS[Math.floor(Math.random() * SPARK_LABELS.length)];
    const created: SparkParticle[] = [
      { id: now, label, offsetX: -18 },
      {
        id: now + 1,
        label: SPARK_LABELS[(Math.floor(Math.random() * SPARK_LABELS.length) + 1) % SPARK_LABELS.length],
        offsetX: 22,
      },
    ];
    setParticles((prev) => [...prev.slice(-4), ...created]);
    setTimeout(() => {
      setParticles((prev) =>
        prev.filter((p) => p.id !== now && p.id !== now + 1)
      );
    }, 1100);
  }, []);

  const reactMascot = useCallback(
    (
      nextMood: MascotMood,
      nextMessage: string,
      opts?: { subLabel?: string; burst?: boolean; holdMs?: number }
    ) => {
      setMood(nextMood);
      setMessage(nextMessage);
      if (opts?.subLabel) setSubLabel(opts.subLabel);
      if (opts?.burst) {
        setBurstKey((k) => k + 1);
        spawnParticles();
      }
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      const hold = opts?.holdMs ?? 6500;
      resetTimerRef.current = setTimeout(() => {
        setMood("idle");
      }, hold);
    },
    [spawnParticles]
  );

  const setCharacter = useCallback(
    (char: MascotCharacter) => {
      setCharacterState(char);
      window.localStorage.setItem("lingolab_mascot_char", char);
      const meta = getCharacterMeta(char);
      reactMascot(
        "happy",
        char === "bear"
          ? "พี่หมี Barnaby พร้อมติวเข้มแล้ว! มีทริค Grammar & Listening เพียบเลยนะ"
          : char === "chibi"
          ? "เย้! น้อง Sprout มาแล้ว มาเก็บ XP และรักษา Streak ไปด้วยกันนะ!"
          : "แท็กทีมคู่หู Barnaby & Sprout พร้อมลุยทุกด่านไปกับคุณแล้ว!",
        { subLabel: meta.name, burst: true }
      );
    },
    [reactMascot]
  );

  const cycleCharacter = useCallback(() => {
    const order: MascotCharacter[] = ["duo", "bear", "chibi"];
    const next = order[(order.indexOf(character) + 1) % order.length];
    setCharacter(next);
  }, [character, setCharacter]);

  const triggerCheer = useCallback(() => {
    const item = CHEER_MESSAGES[cheerIdxRef.current % CHEER_MESSAGES.length];
    cheerIdxRef.current += 1;
    setCheerCount((prev) => {
      const next = prev + 1;
      window.localStorage.setItem("lingolab_cheer_count", String(next));
      return next;
    });
    reactMascot(item.mood, item.text, {
      subLabel: item.tag,
      burst: true,
      holdMs: 7000,
    });
  }, [reactMascot]);

  const triggerExamTip = useCallback(
    (skillHint = "all") => {
      const pool = EXAM_TIPS[skillHint] || EXAM_TIPS.all;
      const tip = pool[tipIdxRef.current % pool.length];
      tipIdxRef.current += 1;
      reactMascot("thinking", tip, {
        subLabel: "Smart Exam Tip",
        burst: false,
        holdMs: 8500,
      });
    },
    [reactMascot]
  );

  return (
    <MascotContext.Provider
      value={{
        character,
        mood,
        message,
        subLabel,
        cheerCount,
        burstKey,
        particles,
        dockMinimized,
        showSheetModal,
        setCharacter,
        cycleCharacter,
        setDockMinimized,
        setShowSheetModal,
        reactMascot,
        triggerCheer,
        triggerExamTip,
      }}
    >
      {children}
    </MascotContext.Provider>
  );
}

export function useMascot() {
  const ctx = useContext(MascotContext);
  if (!ctx) {
    throw new Error("useMascot must be used inside MascotProvider");
  }
  return ctx;
}
