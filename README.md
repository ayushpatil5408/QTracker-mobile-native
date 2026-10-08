# QTracker — Academic Performance Intelligence Cockpit

[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?style=flat&logo=vite&logoColor=white)](https://vitejs.dev/)
[![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=flat&logo=supabase&logoColor=white)](https://supabase.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC?style=flat&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![PWA](https://img.shields.io/badge/PWA-Ready-5A0FC8?style=flat&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)

> **QTracker** is an authoritative, longitudinal study performance intelligence platform built for serious students and competitive entrance-exam aspirants (UPSC, GATE, JEE, NEET, GRE, etc.). It delivers factual, non-evaluative tracking of what you actually studied, question attempt volumes, weighted accuracy curves, and autonomous baseline deviation alerts.

---

## ✨ Features

- **Obsidian Glassmorphism Cockpit**: Sleek dark mode design with multi-point ambient radial lighting, frosted glass panels (`backdrop-blur-xl`), and crisp **Outfit** numeric typography.
- **Canonical Metric Engine**: Mathematical tracking of Study Time, Questions Attempted, Correct/Wrong/Skipped outcomes, Weighted Period Accuracy, and Solving Velocity.
- **Multi-Dimensional Analytics**:
  - Longitudinal accuracy trajectories and daily duration allocation charts.
  - Question outcome composition breakdowns.
  - Cross-dimensional Subject Performance Matrix and Exam Stream allocation.
- **Permanent Audit History**:
  - Deterministic sortable activity ledger.
  - Deep drill-down session inspection drawer.
  - In-place session correction modal.
  - Secure hard-delete with immediate client-state reconciliation.
- **Autonomous Intelligence & Inbox**:
  - Baseline tracking detecting genuine statistically significant shifts (≥8 pp accuracy decline, ≥25% volume/time drops).
  - In-app notification inbox with structured variance evidence.
- **Offline Drafts & PWA Runtime**:
  - IndexedDB draft auto-saving and offline session recovery.
  - Mobile safe-area ergonomics and standalone installation support.
- **Row Level Security (RLS)**: Strict student data isolation enforced at the PostgreSQL database layer.

---

## 🛠 Tech Stack

- **Frontend**: React 18, TypeScript, Vite
- **Styling**: Tailwind CSS, Vanilla CSS design tokens, Lucide Icons
- **Typography**: Outfit (Numeric & Headings), Plus Jakarta Sans, Inter
- **Backend & Database**: Supabase (PostgreSQL 15, Auth, Row Level Security)
- **Local Persistence**: IndexedDB (via `fake-indexeddb` for test suites)
- **Quality**: Vitest (264 passing tests), ESLint 9, TypeScript strict mode

---

## 🚀 Getting Started

### 1. Prerequisites

- **Node.js** (v18.0.0 or later)
- **pnpm** (v8.0.0 or later recommended)

### 2. Installation

```bash
# Clone the repository
git clone https://github.com/ayushpatil5408/QTracker.git
cd QTracker

# Install dependencies
pnpm install
```

### 3. Environment Configuration

Copy `.env.example` to `.env.local` and configure your Supabase project keys:

```bash
cp .env.example .env.local
```

Fill in your Supabase connection parameters:

```env
VITE_APP_ENV=development
VITE_APP_URL=http://localhost:5173
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

### 4. Database Schema Setup

1. Open your Supabase Dashboard: [https://supabase.com/dashboard](https://supabase.com/dashboard)
2. Navigate to **SQL Editor**.
3. Open [`supabase/full_schema.sql`](supabase/full_schema.sql) from this repository, paste it into the editor, and click **Run**.
4. All tables (`subjects`, `exams`, `study_sessions`, `notifications`, `user_notification_preferences`), RLS policies, and triggers will be created.

### 5. Running the Application

```bash
# Start Vite development server
pnpm run dev

# Run unit and integration tests (264 tests)
pnpm test

# Run TypeScript typecheck
pnpm run typecheck

# Run linter
pnpm run lint

# Build for production
pnpm run build
```

---

## ☁️ Deploying to Vercel

### Option A: One-Click Import via Vercel Dashboard

1. Push your code to your GitHub repository: `https://github.com/ayushpatil5408/QTracker.git`.
2. Go to [Vercel Dashboard](https://vercel.com/new).
3. Select **Import Git Repository** and choose `QTracker`.
4. Configure Project Settings:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `./`
   - **Build Command**: `pnpm run build`
   - **Output Directory**: `dist`
5. Add Environment Variables under **Environment Variables**:
   - `VITE_SUPABASE_URL` = `https://your-project.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = `your-anon-key`
6. Click **Deploy**.

> Note: The included [`vercel.json`](vercel.json) automatically handles Single Page Application (SPA) client-side rewrites to `/index.html`.

### Option B: Deploy via Vercel CLI

```bash
npm install -g vercel
vercel login
vercel
```

---

## 📄 License

This project is licensed under the MIT License.
