# Night Post

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fthutuat7-dev%2Fnight-post&env=SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY,SESSION_SECRET,SECRET_WORD_SALT&project-name=night-post&repository-name=night-post)

A cozy, hand-drawn wax-crayon **two-person Advent letter calendar** built with Next.js App Router, TypeScript, HTML5 Canvas, MediaPipe Hands, and Supabase.

Two penfriends practising English together write one daily prompt-based letter from **Dec 11–24**, draw a custom-shaped crayon stamp sealed with a secret word, hang it on their shared **3D Crayon Christmas Tree**, and from **Dec 25 onward** pluck and unseal one envelope a day!

---

## Key Features

- **Phase 1 — Writing (Dec 11–24, `Asia/Ho_Chi_Minh`)**
  - 14 server-gated daily English writing prompts (`src/lib/topics.ts` — future prompts are never leaked to the client).
  - Horizontal ruled letter desk with ≥ 150-word live counter, 3-point checklist, optional 20-minute timer, auto-saved drafts, Day 1 *3 Truths & 1 Lie* mini-game, and an optional **1-question Reading Check quiz**.
  - Custom-shaped **Wax-Crayon Stamp Studio** matching each Advent window's geometry (`wide`, `tall`, `square`, `circle`) with perforated frame, postmark, and salted SHA-256 secret word seal.
- **Interactive 3D Crayon Christmas Tree & Climbing Harvest Santa**
  - Hand-crafted candlelit living room with fireplace, wreath, stockings, snowy window, armchair, and waving crayon snowman.
  - Summon the tree with 3 strict 3D hand gestures (`🖐️ Open Palm` → `✌️ Peace` → `✊ Fist`) or keyboard/tap.
  - Hang your freshly sealed stamp onto any branch; on Opening Day, steer **Harvest Santa** up the branches with `👌 OK Pinch` and close `✊ Fist` to pluck a letter.
- **Phase 2 — Opening (from Dec 25)**
  - One letter per calendar day (server-enforced clock).
  - **Physical 2-sided envelope ritual**: view the front (`From`, `To`, crayon stamp) → guess the secret word (progressive hints at 3 & 5 tries, rate-limited 10/min) → envelope flips 3D to the **back** → click the **crimson wax seal** → flap unfolds and the letter slides out!
  - Play the author's **Quick Reading Check** quiz, highlight your favourite line, add optional margin word suggestions, and send back a playful **Penfriend Note** postcard (`Story & Vibe`, `Cozy Flow`, `Fun Words`, `Smooth English`).
- **Keepsake Album & PDF Export**
  - Collected letters, favourite lines, cozy score trends, and one-click printable PDF keepsake.

---

## Project Architecture

```text
src/
├── app/
│   ├── api/
│   │   ├── album/                  # Keepsake archive & stats
│   │   ├── auth/logout/            # Clear httpOnly session cookie
│   │   ├── days/[dayIndex]/        # Day prompt, draft autosave, seal letter
│   │   ├── dev/time/               # Dev-only server clock simulator
│   │   ├── letters/[letterId]/     # Read letter, submit report, save tree placement
│   │   ├── picks/                  # Daily pick, secret-word guess, lie & quiz guesses
│   │   ├── reports/[reportId]/     # One-time author thank-you note
│   │   ├── rooms/                  # Create room, join/login (2-member cap + bcrypt PIN)
│   │   ├── stamps/[...path]/       # Signed-URL stamp & thumbnail serving
│   │   └── state/                  # Unified room timeline & ornament state
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── illustrations/              # Hand-drawn SVG cottage, snowy village, puppy, charts, stickers
│   ├── letter/
│   │   ├── LetterMiniGames.tsx     # Quick Reading Check & Day 1 Spot the Lie
│   │   └── PenfriendNotePostcard.tsx # Playful rating & reply postcard
│   ├── AlbumView.tsx
│   ├── AsciiHandTreeSpace.tsx      # 3D Crayon Tree canvas, MediaPipe hands & minimal HUD
│   ├── CrayonCanvas.tsx            # Textured wax-crayon drawing studio
│   ├── DevTimeBar.tsx              # Development time-travel presets
│   ├── LetterReaderAndReport.tsx   # Letter reader & highlighting coordinator
│   ├── NightPostApp.tsx            # Top-level view state orchestrator
│   ├── OnboardingGate.tsx          # Room create / join / PIN sign-in
│   ├── Phase2GuessModal.tsx        # 3D flippable 2-sided envelope & wax-seal ritual
│   ├── PromptCard.tsx
│   └── WritingStudio.tsx           # Writing desk, quiz builder & stamp atelier
└── lib/
    ├── db/
    │   ├── index.ts                # Auto-selects Supabase or local JSON store
    │   ├── localStore.ts           # Zero-config local persistence (.night-post-data/)
    │   ├── supabaseStore.ts        # Production Postgres store (service role)
    │   └── types.ts                # Repository interface
    ├── treeScene/
    │   ├── geometry.ts             # Procedural tree foliage, garlands, lights & projection
    │   ├── livingRoomRenderer.ts   # Cozy living room & waving crayon snowman renderer
    │   ├── santaRenderer.ts        # Storybook Climbing Harvest Santa, star & gifts renderer
    │   └── types.ts                # Scene & Santa kinematics types
    ├── auth.ts                     # bcrypt PIN hashing & HMAC session cookies
    ├── config.ts                   # Timeline & security constants
    ├── cryptoHelpers.ts            # Secret word SHA-256 hashing & room codes
    ├── doorShapes.ts               # 6x4 packed 14-window Advent geometry & stamp shapes
    ├── handGestures.ts             # Strict 3D joint-angle hand gesture classifier
    ├── pdfExport.ts                # Printable keepsake PDF builder
    ├── rateLimit.ts                # Sliding-window guess rate limiter
    ├── rules.ts                    # Word count, normalization, hint patterns & rounding
    ├── serverHelpers.ts            # Room auth middleware helper
    ├── stampCompositor.ts          # Perforated stamp frame & postmark compositor
    ├── storage.ts                  # Signed URL storage + sharp thumbnail generation
    ├── time.ts                     # Asia/Ho_Chi_Minh server clock & phase logic
    ├── topics.ts                   # 14 server-only daily writing prompts
    ├── treeSpots.ts                # 28 balanced default tree ornament coordinates
    └── types.ts                    # Shared domain types
supabase/
└── migrations/
    ├── 001_initial.sql             # Core tables & RLS policies
    └── 002_tree_and_quiz.sql       # Tree placement & reading quiz columns
tests/
├── hand-gestures.test.ts           # Strict gesture classifier tests
├── rules.test.ts                   # Word count, normalization & rounding tests
└── server-rules.test.ts            # End-to-end API locking, sealing & opening rule tests
```

---

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Without Supabase credentials, Night Post automatically uses a persistent local store in `.night-post-data/` (gitignored).

### Verification

```bash
npm run typecheck   # TypeScript strict check
npm test            # Vitest unit & server-rule test suite
npm run build       # Production Next.js build
```

### Production Deployment (Vietnam & Mainland China Ready)

Night Post makes **zero runtime requests to blocked third-party CDNs** (fonts are self-hosted via `next/font/google`, MediaPipe Hands WASM/TFLite assets are self-hosted in `public/mediapipe/hands/`, and Supabase stamps are proxied through `/api/stamps/...`).

1. **Database (Free — Supabase)**:
   - Run `supabase/migrations/001_initial.sql` and `002_tree_and_quiz.sql` in your Supabase SQL editor.
   - Copy `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
2. **Hosting (accessible from Mainland China without VPN)**:
   - **Render (Free, Singapore)**: Connect `thutuat7-dev/night-post` using the included `render.yaml` Blueprint (`*.onrender.com`).
   - **Zeabur (Hong Kong / Singapore)**: Connect `thutuat7-dev/night-post` (`Dockerfile` included; optionally mount a `/data` volume instead of Supabase).
   - **Vercel + Custom Domain**: Import on Vercel and attach any custom domain (note: default `*.vercel.app` requires VPN in Mainland China).
