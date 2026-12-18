export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (configured) {
    if (configured === "same-origin" || configured === "/") {
      return "";
    }
    return configured.replace(/\/+$/, "");
  }
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return "http://localhost:8000";
    }
    // Same-origin routing on Vercel (Preview & Production) via Vercel Services rewrites
    return "";
  }
  return process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:8000";
}

export function getWsBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_WS_URL?.trim();
  if (configured) {
    if (configured === "same-origin" || configured === "/") {
      if (typeof window !== "undefined") {
        const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:";
        return `${wsProto}//${window.location.host}`;
      }
      return "ws://localhost:3000";
    }
    return configured.replace(/\/+$/, "");
  }
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return "ws://localhost:8000";
    }
    const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${wsProto}//${window.location.host}`;
  }
  return "ws://localhost:8000";
}

export function resolveMediaUrl(mediaPath?: string | null): string {
  if (!mediaPath) return "";
  if (/^https?:\/\//i.test(mediaPath)) return mediaPath;
  const normalized = mediaPath.startsWith("/") ? mediaPath : `/${mediaPath}`;
  // Static /media/audio/* files exist in frontend/public/media/audio as well,
  // so relative URLs work directly on Vercel CDN while getApiBaseUrl() also works locally.
  if (normalized.startsWith("/media/")) {
    const base = getApiBaseUrl();
    return base ? `${base}${normalized}` : normalized;
  }
  return `${getApiBaseUrl()}${normalized}`;
}

export const API_BASE_URL = getApiBaseUrl();
export const WS_BASE_URL = getWsBaseUrl();

export interface UserProfile {
  id: string;
  email: string;
  display_name: string;
  short_name: string;
  avatar_url: string;
  bio?: string;
  avatar_frame?: "petrol" | "acid_gold" | "berry_flame" | "emerald_sync";
  banner_theme?:
    | "winter_peak"
    | "petrol_aurora"
    | "crimson_arena"
    | "golden_mastery";
  title_badge?:
    | "toeic_challenger"
    | "grammar_tactician"
    | "listening_ace"
    | "reading_strategist"
    | "streak_guardian"
    | "exit_scholar";
  mascot_buddy?: "duo" | "bear" | "chibi";
  level: number;
  xp: number;
  daily_streak: number;
  target_toeic: number;
  desktop_sec: number;
  mobile_sec: number;
  total_sec: number;
  today_sec: number;
}

export interface ActiveSessionSummary {
  id: string;
  module_id?: string;
  title: string;
  mode: string;
  status: "active" | "paused" | "completed";
  device_type: "desktop" | "mobile";
  duration_sec: number;
  current_index: number;
  total_questions: number;
  hp_left: number;
  combo: number;
  xp_earned: number;
  updated_at?: string;
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const storedToken =
    token ??
    (typeof window !== "undefined"
      ? window.localStorage.getItem("lingolab_token")
      : null);

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (storedToken) {
    headers["Authorization"] = `Bearer ${storedToken}`;
  }

  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) detail = errBody.detail;
    } catch {
      // ignore json parse error
    }
    throw new Error(detail);
  }

  return (await res.json()) as T;
}
