export type AvatarFrameId =
  | "petrol"
  | "acid_gold"
  | "berry_flame"
  | "emerald_sync";

export type BannerThemeId =
  | "winter_peak"
  | "petrol_aurora"
  | "crimson_arena"
  | "golden_mastery";

export type TitleBadgeId =
  | "toeic_challenger"
  | "grammar_tactician"
  | "listening_ace"
  | "reading_strategist"
  | "streak_guardian"
  | "exit_scholar";

export interface AvatarPresetItem {
  id: string;
  label: string;
  subLabel: string;
  url: string;
}

export interface AvatarFrameMeta {
  id: AvatarFrameId;
  label: string;
  description: string;
  ringClass: string;
  compactRingClass: string;
  chipClass: string;
}

export interface BannerThemeMeta {
  id: BannerThemeId;
  label: string;
  description: string;
  imageSrc?: string;
  gradientClass: string;
  accentOrbClass: string;
  pillClass: string;
}

export interface TitleBadgeMeta {
  id: TitleBadgeId;
  label: string;
  thaiHint: string;
  icon: string;
  pillClass: string;
}

export const AVATAR_PRESETS: AvatarPresetItem[] = [
  {
    id: "avatar_1",
    label: "Alex Classic",
    subLabel: "Studio Portrait",
    url: "/images/avatar_1.png",
  },
  {
    id: "avatar_2",
    label: "Campus Scholar",
    subLabel: "Exit Exam Focus",
    url: "/images/avatar_2.png",
  },
  {
    id: "avatar_3",
    label: "Night Sprinter",
    subLabel: "Late-Night Study",
    url: "/images/avatar_3.png",
  },
  {
    id: "avatar_4",
    label: "Score Architect",
    subLabel: "750+ Club",
    url: "/images/avatar_4.png",
  },
  {
    id: "mascot_bear",
    label: "Barnaby Tutor",
    subLabel: "Academic Bear",
    url: "/mascots/bear-happy.png",
  },
  {
    id: "mascot_chibi",
    label: "Sprout Buddy",
    subLabel: "Streak Mascot",
    url: "/mascots/chibi-happy.png",
  },
];

export const AVATAR_FRAMES: AvatarFrameMeta[] = [
  {
    id: "acid_gold",
    label: "Acid Gold Glow",
    description: "ขอบทองครีมสว่างพิเศษสำหรับสายเก็บเลเวล",
    ringClass:
      "ring-[3px] ring-acid-yellow border-[3px] border-canvas-bg shadow-[0_0_26px_rgba(252,232,184,0.36)]",
    compactRingClass:
      "ring-2 ring-acid-yellow border border-canvas-bg shadow-[0_0_12px_rgba(252,232,184,0.28)]",
    chipClass: "bg-acid-yellow text-on-acid-yellow",
  },
  {
    id: "petrol",
    label: "Petrol Classic",
    description: "โทนน้ำเงินเข้มสุขุมสไตล์ห้องแล็บ LingoLab",
    ringClass:
      "ring-[3px] ring-slate-mid border-[3px] border-matte-black shadow-[0_10px_24px_rgba(24,79,97,0.48)]",
    compactRingClass: "ring-2 ring-slate-mid border border-matte-black",
    chipClass: "bg-matte-black text-on-matte-black border border-slate-mid/50",
  },
  {
    id: "berry_flame",
    label: "Crimson Streak",
    description: "กรอบแดงเพลิงสำหรับสายรักษา Daily Streak",
    ringClass:
      "ring-[3px] ring-berry-soft border-[3px] border-acid-yellow/60 shadow-[0_0_26px_rgba(150,41,28,0.52)]",
    compactRingClass:
      "ring-2 ring-berry-soft border border-acid-yellow/50 shadow-[0_0_12px_rgba(150,41,28,0.35)]",
    chipClass: "bg-berry text-on-berry",
  },
  {
    id: "emerald_sync",
    label: "Emerald Sync",
    description: "วงแหวนสีเขียวสดซิงก์ข้ามอุปกรณ์ 24/7",
    ringClass:
      "ring-[3px] ring-sync-green border-[3px] border-sync-green-tint shadow-[0_0_24px_rgba(34,197,94,0.34)]",
    compactRingClass:
      "ring-2 ring-sync-green border border-sync-green-tint shadow-[0_0_10px_rgba(34,197,94,0.25)]",
    chipClass:
      "bg-sync-green-tint text-on-sync-green-tint border border-sync-green/40",
  },
];

export const BANNER_THEMES: BannerThemeMeta[] = [
  {
    id: "winter_peak",
    label: "Winter Peak",
    description: "ยอดเขาหิมะยามเช้าพร้อมม่านหมอก Petrol Teal",
    imageSrc: "/images/winter-hero.png",
    gradientClass:
      "bg-gradient-to-br from-matte-black/90 via-olive-dark-end/85 to-canvas-bg/95",
    accentOrbClass: "bg-acid-yellow/20",
    pillClass: "bg-matte-black/80 text-on-matte-black border-white/15",
  },
  {
    id: "petrol_aurora",
    label: "Petrol Aurora",
    description: "คลื่นแสงสีน้ำเงินเข้มตัดประกายดาวห้องแล็บ",
    gradientClass:
      "bg-gradient-to-br from-slate-deep via-olive-dark-end to-canvas-bg",
    accentOrbClass: "bg-slate-mid/35",
    pillClass: "bg-canvas-bg/80 text-acid-yellow border-slate-mid/40",
  },
  {
    id: "crimson_arena",
    label: "Boss Arena",
    description: "โทนแดงเข้มสนามประลอง Boss Quest คูณสอง XP",
    gradientClass:
      "bg-gradient-to-br from-berry via-olive-dark-end to-canvas-bg",
    accentOrbClass: "bg-berry-soft/35",
    pillClass: "bg-berry/80 text-on-berry border-acid-yellow/35",
  },
  {
    id: "golden_mastery",
    label: "Golden Mastery",
    description: "ประกายทองครีมแห่งผู้พิชิตคะแนนเป้าหมาย 800+",
    gradientClass:
      "bg-gradient-to-br from-olive-dark-end via-neutral-subtle to-canvas-bg",
    accentOrbClass: "bg-acid-yellow/30",
    pillClass: "bg-acid-yellow text-on-acid-yellow border-acid-yellow",
  },
];

export const TITLE_BADGES: TitleBadgeMeta[] = [
  {
    id: "toeic_challenger",
    label: "TOEIC Challenger",
    thaiHint: "ผู้ท้าชิงคะแนน TOEIC เป้าหมายใหญ่",
    icon: "workspace_premium",
    pillClass:
      "bg-acid-yellow text-on-acid-yellow border border-acid-yellow-soft",
  },
  {
    id: "grammar_tactician",
    label: "Grammar Tactician",
    thaiHint: "นักวางกลยุทธ์โครงสร้างไวยากรณ์ Part 5-6",
    icon: "auto_fix_high",
    pillClass:
      "bg-matte-black text-acid-yellow border border-slate-mid/50",
  },
  {
    id: "listening_ace",
    label: "Listening Ace",
    thaiHint: "หูทิพย์จับใจความพาร์ทฟัง Part 1-4",
    icon: "headphones",
    pillClass:
      "bg-matte-black text-on-matte-black border border-white/20",
  },
  {
    id: "reading_strategist",
    label: "Reading Strategist",
    thaiHint: "จอมสแกนบทความยาว Part 7 ไวติดจรวด",
    icon: "menu_book",
    pillClass:
      "bg-neutral-subtle text-acid-yellow border border-outline-subtle",
  },
  {
    id: "streak_guardian",
    label: "Streak Guardian",
    thaiHint: "ผู้พิทักษ์ไฟลุก Daily Streak ไม่มีวันดับ",
    icon: "local_fire_department",
    pillClass: "bg-berry text-on-berry border border-acid-yellow/35",
  },
  {
    id: "exit_scholar",
    label: "Exit Exam Scholar",
    thaiHint: "บัณฑิตพร้อมผ่านเกณฑ์ Exit Exam มหาวิทยาลัย",
    icon: "school",
    pillClass:
      "bg-sync-green-tint text-on-sync-green-tint border border-sync-green/40",
  },
];

export function buildDiceBearAvatarUrl(seed: string): string {
  const cleanSeed = encodeURIComponent(seed.trim() || "LingoLabLearner");
  return `https://api.dicebear.com/9.x/notionists/svg?seed=${cleanSeed}&backgroundColor=fce8b8`;
}

export function resolveUserAvatar(avatarUrl?: string | null): string {
  const trimmed = avatarUrl?.trim();
  if (!trimmed) return "/images/avatar_1.png";
  return trimmed;
}

export function getFrameMeta(frameId?: string | null): AvatarFrameMeta {
  return (
    AVATAR_FRAMES.find((f) => f.id === frameId) ?? AVATAR_FRAMES[0]
  );
}

export function getBannerMeta(bannerId?: string | null): BannerThemeMeta {
  return (
    BANNER_THEMES.find((b) => b.id === bannerId) ?? BANNER_THEMES[0]
  );
}

export function getTitleBadgeMeta(badgeId?: string | null): TitleBadgeMeta {
  return (
    TITLE_BADGES.find((t) => t.id === badgeId) ?? TITLE_BADGES[0]
  );
}
