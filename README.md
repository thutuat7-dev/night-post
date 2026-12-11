# ✉️ Night Post — Two-Person IELTS Advent Letter Calendar

[![Live Demo](https://img.shields.io/badge/Live%20Demo-night--post.onrender.com-B8352E?style=for-the-badge)](https://night-post.onrender.com)
[![Next.js 15](https://img.shields.io/badge/Next.js-15%20App%20Router-1F3557?style=for-the-badge&logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-2F5D46?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS%20%2B%20Storage-3ECF8E?style=for-the-badge&logo=supabase)](https://supabase.com)
[![Zero-Cost Cloud](https://img.shields.io/badge/Cloud%20Cost-%240%2Fmonth-E8B64A?style=for-the-badge)](#architecture--0month-scale-engineering)

> **A cozy, hand-illustrated wax-crayon web app for two penfriends practising English writing & reading together — featuring a collaborative Topic Draft, daily IELTS-style prompts, a 4-option Reading Check, a crayon stamp atelier, a 3D hand-gesture Christmas tree, and wax-sealed letter unsealing.**

👉 **Try it in 1 click (no sign-up or 2nd player needed):** open [**https://night-post.onrender.com**](https://night-post.onrender.com) and click **`✦ Try Interactive Demo (1 click)`**!

---

## ✨ Key Features

### 1. One-Time Collaborative Topic Draft
- Right after creating a room (either **Start Today · 14 days** or **Christmas · Dec 11–24**), both penfriends browse **28 topic teasers** (`Letter`, `Chart`, `Task 2`, `Diary`) and independently pick 8 favourites.
- Hidden theme tags (`partner` / `self` / `fun`) and full prompt instructions stay strictly server-side so nothing leaks before its day opens.
- Once both pick, the server automatically builds a balanced 12-day schedule for **Days 2–13** (mutual matches first, alternating solo picks, interleaved formats). **Day 1** (*Hello, penfriend*) can already be written during the draft; **Day 14** (*Looking back*) is fixed.

### 2. Daily IELTS-Style Writing Desk & Exam Tips
- **Adaptive Length Levels**: `short` tasks (Letters, Charts, Diaries) use a **10-min timer / 80-word minimum**; `long` tasks (Task 2 essays, Day 1, Day 14) use a **15-min timer / 120-word minimum**.
- Compact hand-inked empty chart templates (**Line 4 pts · Pie 4 slices · Table 3×2 · Maps 4 items · Process 4 steps**) designed to be filled in under a minute.
- Collapsible **Exam Tips** drawer (closed by default) with 3-step Plan, Watch-out cue, and **tappable Useful Language chips** that insert directly at the writer's cursor.
- Local + 10-second server draft autosave, server-side word recounting (excluding greetings and punctuation-only tokens).

### 3. IELTS Reading Check (4-Option Quiz, Days 2–14)
- After writing Days 2–14, the writer authors **1 IELTS-Reading-style multiple-choice question (A–D)** with starter chips, an optional clickable evidence sentence from their letter, and a soft paraphrase warning if the right option shares > 60% of its words with the evidence.
- Day 1 keeps the playful **3 Truths & 1 Lie** mini-game.
- For the reader, options are **deterministically shuffled** per `(letterId + readerId)`. Correct index and evidence never leave the server until the reader submits their single attempt (`POST /api/quiz/[letterId]`).
- Answering reveals the result (with celebration snow burst for *"Band 9 reader!"*), highlights & scrolls to the evidence sentence in yellow, and unlocks the reply postcard.

### 4. Hand-Drawn Crayon Stamp Atelier & WebP Pipeline
- Pressure/speed-sensitive textured wax-crayon HTML5 Canvas (24 vintage colours, 3 brush sizes, crayon eraser, tolerance bucket fill, 30-step undo/redo, mobile touch-safe `touch-action: none`).
- Client composites perforated stamp frame + postmark; server compresses stamps via `sharp` into **lightweight WebP (~25 KB full / ~10 KB thumbnail)** — cutting storage usage by ~8× to comfortably support thousands of users on free-tier storage.

### 5. 3D Crayon Christmas Tree with Hand-Gesture Computer Vision
- Self-hosted **MediaPipe Hands** (`public/mediapipe/hands/`) lets users summon the 3D Christmas tree using hand gestures (`Open Palm` → `V-Sign` → `Fist` to pluck an ornament, or `OK` gesture to steer Santa along the tree) with full mouse/touch fallback.
- During Opening Phase, plucking a partner's ornament flips the envelope to break the crimson wax seal, prompts the **Secret Word** guess (normalized accents/spaces/plurals, progressive hints after 3 and 5 wrong tries, 10/min rate limit), and slides out the letter!

### 6. Penfriend Note (Examiner's Report) & Keepsake Album
- Reply postcard with 4 playful 1.0–9.0 sliders (0.5 IELTS rounding), required highlighted favourite line, optional inline word corrections, 20+ word note, and 8 crayon reaction stickers.
- **Keepsake Album**: score progression line chart, per-member Reading Check scoreboard (`X / Y correct` + per-day `✓ / ✗` pills), favourite lines gallery, and one-click **PDF keepsake export** (`jspdf`).

---

## 🏗️ Architecture & $0/Month Scale Engineering

```mermaid
flowchart LR
  U["Browser (Vietnam & China, VPN-Free)"]
  U -->|"Self-hosted Fonts & MediaPipe"| NEXT["Next.js 15 App Router (Render Singapore)"]
  NEXT -->|"First-party HMAC Proxy /api/stamps/..."| ST["Supabase Private Storage (WebP)"]
  NEXT -->|"Service Role Key (Strict Server Rules)"| DB["Supabase Postgres + RLS"]
```

- **Zero External Runtime CDNs (China-Accessible without VPN)**: Google Fonts bundled via `next/font/google`, `@mediapipe/hands` WASM/models self-hosted in `public/mediapipe/hands/`, and private storage stamps served through a first-party HMAC-signed `/api/stamps/[...path]` proxy with `Cache-Control: private, max-age=86400, immutable`.
- **Server-Side Security Invariants (100% Tested)**:
  - Clients never query Postgres directly (RLS enabled on all tables; all access flows through authenticated server route handlers with `httpOnly`, `SameSite=Lax` signed cookies + bcrypt PINs).
  - Server clock only (`Asia/Ho_Chi_Minh`); future prompts, pre-Christmas letter bodies, secret hashes, hidden topic tags, and unanswered quiz answers **never leave the server**.
  - IP-based rate limits on room creation and guessing.

---

## 🚀 Local Development & Tests

```bash
# Install dependencies
npm install

# Run strict TypeScript check
npm run typecheck

# Run full unit + server-rule integration test suite (Vitest)
npm test

# Start local dev server (works offline with local JSON + WebP storage out of the box!)
npm run dev
```

### Environment Variables (Production / Supabase)
| Variable | Description |
|---|---|
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key (server-only) |
| `SUPABASE_STAMPS_BUCKET` | Private bucket name (`stamps`) |
| `NIGHT_POST_SESSION_SECRET` | Random 32+ char HMAC secret for session & stamp URLs |
| `NIGHT_POST_SECRET_SALT` | Random 32+ char salt for SHA-256 secret word hashes |

Run [`supabase/setup_all.sql`](supabase/setup_all.sql) once in Supabase SQL Editor to provision all tables, RLS policies, and the private `stamps` bucket.

---

## 📂 Project Structure

```text
src/
├── app/api/
│   ├── rooms/              # Room creation (flexible start date + anti-spam rate limit) & join
│   ├── topic-draft/        # One-time 28-teaser Topic Draft & automatic schedule builder
│   ├── demo/               # 1-click pre-populated Interactive Portfolio Demo room
│   ├── public-stats/       # Anonymous aggregate traction counters
│   ├── days/[dayIndex]/    # Open prompt fetch, draft autosave, and server-validated seal
│   ├── picks/              # Daily 1-letter pick, secret-word guess, and Day 1 lie guess
│   ├── quiz/[letterId]/    # Privacy-safe 1-attempt IELTS Reading Check grading
│   ├── letters/[letterId]/ # Visibility-gated reader & Examiner's Report submission
│   ├── album/              # Keepsake gallery, IELTS progression & Reading Check stats
│   └── stamps/[...path]/   # First-party HMAC-signed WebP/PNG storage proxy
├── components/
│   ├── OnboardingGate.tsx  # Landing spread, flexible start toggle & 1-click Demo launcher
│   ├── TopicDraftScreen.tsx# 28-teaser collaborative Topic Draft UI
│   ├── WritingStudio.tsx   # Adaptive length writing desk, Exam Tips & Crayon Stamp Atelier
│   ├── writing/            # 4-option ReadingCheckBuilder with optional evidence picker
│   ├── AsciiHandTreeSpace.tsx # 3D Crayon Christmas Tree + self-hosted MediaPipe hand gestures
│   ├── letter/             # Open-book Reading Check, Spot the Lie & Penfriend Note postcard
│   └── AlbumView.tsx       # Keepsake collection, score chart, Reading Check scoreboard & PDF
└── lib/
    ├── topics.ts           # Server-only 30-topic bank (2 fixed + 28 pool) & schedule builder
    ├── rules.ts            # Word counting, secret normalization, quiz validation & shuffle
    ├── storage.ts          # Sharp WebP compression + local/Supabase private storage adapter
    └── db/                 # Swappable NightPostStore (LocalFileStore & SupabaseStore)
tests/
├── rules.test.ts           # Pure domain rules (word counts, Band rounding, shuffle, quiz rules)
├── server-rules.test.ts    # End-to-end API security, privacy, Topic Draft, Reading Check & Demo
└── hand-gestures.test.ts   # MediaPipe landmark gesture classification accuracy
```

---

Built with love for two penfriends practising English every evening ✦
