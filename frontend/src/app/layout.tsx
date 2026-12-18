import type { Metadata } from "next";
import "./globals.css";
import { SyncProvider } from "@/context/SyncContext";
import { MascotProvider } from "@/context/MascotContext";
import { MascotModelSheetModal } from "@/components/MascotCompanion";

export const metadata: Metadata = {
  title: "LingoLab — Gamified TOEIC & Exit Exam Prep",
  description:
    "ห้องแล็บฝึกภาษาและวิเคราะห์จุดอ่อนข้อสอบ TOEIC & Exit Exam พร้อมคู่หูมาสคอตและระบบซิงก์เวลาเรียนข้ามอุปกรณ์แบบเรียลไทม์",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
          rel="stylesheet"
        />
      </head>
      <body className="bg-canvas-bg text-on-card-surface font-body antialiased selection:bg-berry selection:text-on-berry">
        <SyncProvider>
          <MascotProvider>
            {children}
            <MascotModelSheetModal />
          </MascotProvider>
        </SyncProvider>
      </body>
    </html>
  );
}
