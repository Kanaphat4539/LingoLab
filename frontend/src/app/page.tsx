"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function IndexRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    const token = window.localStorage.getItem("lingolab_token");
    router.replace(token ? "/home" : "/login");
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas-bg">
      <div className="inline-flex items-center gap-sm px-xl py-md rounded-full bg-card-surface shadow-[0_8px_24px_rgba(20,21,23,0.04)]">
        <span className="w-2.5 h-2.5 rounded-full bg-acid-yellow animate-ping" />
        <span className="font-label text-label-lg text-on-card-surface">
          Loading LingoLab...
        </span>
      </div>
    </div>
  );
}
