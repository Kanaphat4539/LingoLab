export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export const WS_BASE_URL =
  process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000";

export interface UserProfile {
  id: string;
  email: string;
  display_name: string;
  short_name: string;
  avatar_url: string;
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

  const res = await fetch(`${API_BASE_URL}${path}`, {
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
