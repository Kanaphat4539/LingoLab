"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  ActiveSessionSummary,
  apiFetch,
  getWsBaseUrl,
  UserProfile,
} from "@/lib/api";
import { detectDeviceType } from "@/lib/format";

interface SyncContextValue {
  token: string | null;
  user: UserProfile | null;
  activeSession: ActiveSessionSummary | null;
  connectedDevices: string[];
  wsConnected: boolean;
  dbMode: string;
  loadingAuth: boolean;
  deviceType: "desktop" | "mobile";
  setAuthData: (
    token: string,
    user: UserProfile,
    activeSession: ActiveSessionSummary | null,
    dbMode?: string
  ) => void;
  updateLocalUser: (
    user: UserProfile,
    activeSession?: ActiveSessionSummary | null,
    dbMode?: string
  ) => void;
  refreshProfile: () => Promise<void>;
  sendWsHeartbeat: (payload: {
    session_id?: string;
    delta_sec: number;
    current_index?: number;
    status?: "active" | "paused";
  }) => boolean;
  logout: () => void;
}

const SyncContext = createContext<SyncContextValue | undefined>(undefined);

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeSession, setActiveSession] =
    useState<ActiveSessionSummary | null>(null);
  const [connectedDevices, setConnectedDevices] = useState<string[]>([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [dbMode, setDbMode] = useState("mongodb");
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [deviceType, setDeviceType] = useState<"desktop" | "mobile">("desktop");

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const updateDevice = () => setDeviceType(detectDeviceType());
    updateDevice();
    window.addEventListener("resize", updateDevice);
    return () => window.removeEventListener("resize", updateDevice);
  }, []);

  const setAuthData = useCallback(
    (
      newToken: string,
      newUser: UserProfile,
      newActiveSession: ActiveSessionSummary | null,
      mode?: string
    ) => {
      window.localStorage.setItem("lingolab_token", newToken);
      setToken(newToken);
      setUser(newUser);
      setActiveSession(newActiveSession);
      if (mode) setDbMode(mode);
    },
    []
  );

  const updateLocalUser = useCallback(
    (
      updatedUser: UserProfile,
      updatedActiveSession?: ActiveSessionSummary | null,
      mode?: string
    ) => {
      setUser(updatedUser);
      if (updatedActiveSession !== undefined) {
        setActiveSession(updatedActiveSession);
      }
      if (mode) setDbMode(mode);
    },
    []
  );

  const logout = useCallback(() => {
    window.localStorage.removeItem("lingolab_token");
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setToken(null);
    setUser(null);
    setActiveSession(null);
    setWsConnected(false);
    router.push("/login");
  }, [router]);

  const refreshProfile = useCallback(async () => {
    const saved = window.localStorage.getItem("lingolab_token");
    if (!saved) {
      setLoadingAuth(false);
      return;
    }
    try {
      const data = await apiFetch<{
        user: UserProfile;
        active_session: ActiveSessionSummary | null;
        db_mode: string;
      }>("/api/auth/me", {}, saved);
      setToken(saved);
      setUser(data.user);
      setActiveSession(data.active_session);
      setDbMode(data.db_mode);
    } catch {
      window.localStorage.removeItem("lingolab_token");
      setToken(null);
      setUser(null);
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  // Live Cross-Device WebSocket Sync
  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    let pingInterval: ReturnType<typeof setInterval> | null = null;

    const connectWs = () => {
      if (cancelled) return;
      const dev = detectDeviceType();
      const wsUrl = `${getWsBaseUrl()}/ws/sync?token=${encodeURIComponent(
        token
      )}&device=${dev}`;

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!cancelled) {
            setWsConnected(true);
            if (pingInterval) clearInterval(pingInterval);
            pingInterval = setInterval(() => {
              if (
                ws.readyState === WebSocket.OPEN &&
                (typeof document === "undefined" ||
                  document.visibilityState === "visible")
              ) {
                ws.send(JSON.stringify({ type: "ping" }));
              }
            }, 15000);
          }
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            if (msg.user) {
              setUser(msg.user);
            }
            if ("active_session" in msg) {
              setActiveSession(msg.active_session);
            }
            if (Array.isArray(msg.connected_devices)) {
              setConnectedDevices(msg.connected_devices);
            }
          } catch {
            // ignore malformed frame
          }
        };

        ws.onclose = () => {
          if (pingInterval) {
            clearInterval(pingInterval);
            pingInterval = null;
          }
          if (!cancelled) {
            setWsConnected(false);
            reconnectTimerRef.current = setTimeout(connectWs, 3000);
          }
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        reconnectTimerRef.current = setTimeout(connectWs, 3000);
      }
    };

    connectWs();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshProfile();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibility);
      if (pingInterval) clearInterval(pingInterval);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [token, deviceType, refreshProfile]);

  const sendWsHeartbeat = useCallback(
    (payload: {
      session_id?: string;
      delta_sec: number;
      current_index?: number;
      status?: "active" | "paused";
    }): boolean => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: "heartbeat",
            ...payload,
          })
        );
        return true;
      }
      return false;
    },
    []
  );

  return (
    <SyncContext.Provider
      value={{
        token,
        user,
        activeSession,
        connectedDevices,
        wsConnected,
        dbMode,
        loadingAuth,
        deviceType,
        setAuthData,
        updateLocalUser,
        refreshProfile,
        sendWsHeartbeat,
        logout,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
}

export function useSync() {
  const ctx = useContext(SyncContext);
  if (!ctx) {
    throw new Error("useSync must be used inside SyncProvider");
  }
  return ctx;
}
