# LingoLab — Gamified TOEIC & Exit Exam Prep Platform

ห้องแล็บฝึกภาษาและวิเคราะห์จุดอ่อนข้อสอบ (**Listening, Reading, Grammar, Writing**) สำหรับ **TOEIC** และ **University Exit Exam** พร้อมระบบ **Cross-Device Realtime Study Time Sync** ซิงก์เวลาเรียนและด่านที่ทำค้างข้ามคอมพิวเตอร์และมือถือแบบเรียลไทม์

## Tech Stack
- **Frontend:** Next.js 15 (App Router) + TypeScript + Tailwind CSS (Bento-Grid Responsive Desktop & Mobile)
- **Backend & Realtime Sync:** FastAPI + WebSockets (`/ws/sync`) + JWT Auth
- **Database:** MongoDB (`Motor` Async Driver) พร้อมระบบ Persistent Local Fallback อัตโนมัติหากยังไม่ได้เปิด MongoDB Server
- **Media Streaming:** FastAPI Static Media (`/media/audio/*.wav`) คู่กับ Web Speech Synthesis รองรับการปรับความเร็วเสียง (`0.75x`, `1.0x`, `1.25x`, `1.5x`)

---

## วิธีรันโปรเจกต์ (Quick Start)

### 1. (ทางเลือก) รัน MongoDB ด้วย Docker หรือใช้ MongoDB Atlas
- **รันผ่าน Docker:**
  ```powershell
  docker compose up -d
  ```
- **หรือใช้ MongoDB Atlas:** แก้ไขค่า `MONGO_URI` ในไฟล์ `backend/.env`
- *(หากยังไม่ได้รัน MongoDB ตัว Backend จะสลับไปใช้ฐานข้อมูลจำลอง `backend/data/local_db.json` ให้อัตโนมัติทันที เพื่อให้เปิดทดสอบทุกฟีเจอร์ได้โดยไม่สะดุด)*

### 2. รัน Backend (FastAPI — พอร์ต `8000`)
```powershell
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --host 0.0.0.0 --port 8000
```
- API Docs (Swagger UI): `http://localhost:8000/docs`

### 3. รัน Frontend (Next.js — พอร์ต `3000`)
เปิดอีก Terminal:
```powershell
cd frontend
npm run dev
```
- เปิดเว็บที่: `http://localhost:3000`

### บัญชีทดสอบเริ่มต้น (Demo Account)
- **Email:** `alex.chen@university.edu`
- **Password:** `password123`
*(หรือกดปุ่ม **Continue with Google** / สมัครสมาชิกใหม่ในแท็บ **Sign Up** ได้ทันที)*

---

## วิธีทดสอบ Cross-Device Sync (Desktop <-> Mobile)
1. เปิด `http://localhost:3000` บนหน้าต่างเบราว์เซอร์ปกติ (โหมด **Desktop**) แล้วเข้าด่าน `/arena`
2. เปิด `http://localhost:3000/home` ในอีกหน้าต่างเบราว์เซอร์ แล้วบีบความกว้างหน้าจอให้แคบลง (`< 1024px` เพื่อจำลองโหมด **Mobile**)
3. เมื่อทำข้อสอบหรือปล่อยเวลาเดินในหน้า `/arena` ทุกๆ 10 วินาที (หรือเมื่อกดตรวจคำตอบ) แถบเวลาเรียนและแบนเนอร์ **Resume Quest** ในหน้าจอมือถือจะอัปเดตตรงกันอัตโนมัติโดยไม่ต้องกด Refresh และหากพับหน้าจอ/สลับแท็บ ระบบ **Anti-AFK** จะหยุดเวลาให้อัตโนมัติ
