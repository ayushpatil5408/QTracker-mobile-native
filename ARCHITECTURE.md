# QTracker — Architecture Documentation

## 1. Project Purpose

**QTracker** is a personal academic performance tracking and analytics platform designed specifically for students and entrance-exam aspirants (e.g., NEET PG, USMLE, INI-CET, JEE, Civil Services, and self-directed academic learners).

### Core Thesis
> *"Track what you actually did. See exactly how you are progressing."*

Unlike conventional Learning Management Systems (LMS), question banks, coaching platforms, or commercial content marketplaces, QTracker is not an instructional tool. Its sole objective is **measurement, analytical transparency, and longitudinal performance intelligence**.

Students log real study sessions with:
- Study date and duration (in minutes)
- Subject (mandatory)
- Exam stream (strictly **optional** — general study activity without an exam is fully valid)
- Question outcome metrics: target questions (optional), correct, wrong, and skipped questions

QTracker converts these raw logs into structured performance analytics (accuracy, velocity, completion, volume, and consistency) across daily, weekly, monthly, and all-time periods without manufacturing drama, unsolicited coaching advice, or fake data.

---

## 2. Technology Stack

| Layer | Technology | Rationale & Architectural Choice |
| :--- | :--- | :--- |
| **Language** | **TypeScript 5.6+** | Strict type safety (`strict: true`, `noImplicitOverride`, `noUncheckedIndexedAccess`) guarantees rock-solid domain models with zero `any`. |
| **Framework** | **React 18.3+** | Declarative component model, component-level lifecycle hooks, and concurrent rendering compatibility. |
| **Build Tool** | **Vite 5.4+** | Instant HMR during development, optimized Rollup bundling, and native ES modules support. |
| **Routing** | **React Router 6.28+ (v7-ready)** | Client-side routing with nested layouts, declarative catch-alls, and standard future-flag migrations (`v7_relativeSplatPath`, `v7_startTransition`). |
| **Styling** | **Tailwind CSS 3.4+ & CSS Tokens** | Custom CSS design tokens in `src/styles/tokens.css` with HSL/HEX properties mapped to Tailwind utilities. Mobile-first and high-contrast. |
| **Icons** | **Lucide React** | Accessible, consistent iconography aligned with academic cockpit aesthetics. |
| **Testing** | **Vitest 2.1+ & React Testing Library** | Unit tests for pure metric math, integration tests for routing, and component tests for UI accessibility. |
| **Code Quality** | **ESLint 9 (Flat Config) & Prettier** | Unified linting for TypeScript, React hooks, and code style. |

---

## 3. Folder Structure

The repository follows a clean, feature-modular, layer-separated structure:

```
src/
├── app/                      # Application bootstrap & routing
│   ├── App.tsx               # Root component with ErrorBoundary & RouterProvider
│   └── router.tsx            # Declarative React Router route definitions
│
├── components/               # Design system & reusable primitives
│   ├── ui/                   # Reusable UI controls (Button, Input, Card, Stat, Tabs, etc.)
│   ├── layout/               # Global shell (AppShell, Sidebar, TopNav, MobileNav)
│   └── feedback/             # System feedback (ErrorBoundary, EmptyState, ErrorState, LoadingState)
│
├── features/                 # Modular domain slices
│   ├── auth/                 # Auth shells (Login, Signup, ForgotPassword, Verify)
│   ├── dashboard/            # Future dashboard widgets & view logic
│   ├── sessions/             # Session entry & editing logic
│   ├── subjects/             # Subject management & archives
│   ├── exams/                # Exam streams & associations
│   ├── analytics/            # Longitudinal charts & comparisons
│   ├── history/              # History list & audit logs
│   ├── notifications/        # In-app inbox & rule engine
│   └── profile/              # User preferences & timezone configuration
│
├── pages/                    # Route-level views (page shells)
│   ├── DashboardPage.tsx     # Academic dashboard overview
│   ├── LogSessionPage.tsx    # Study session capture & live derived metrics preview
│   ├── AnalyticsPage.tsx     # Performance analytics & dimension filters
│   ├── HistoryPage.tsx       # Chronological audit log & search
│   ├── InboxPage.tsx         # Performance alerts & notifications stream
│   ├── ProfilePage.tsx       # Student profile & timezone preference
│   ├── SettingsPage.tsx      # Notification thresholds & entity archives
│   └── NotFoundPage.tsx      # Accessible 404 handler
│
├── lib/                      # Core domain libraries & pure helpers
│   ├── constants.ts          # Routes, nav configs, time windows
│   ├── formatters.ts         # Durations, percentages, dates, and counts
│   ├── metrics.ts            # Canonical calculation engine (PRD formulas)
│   └── utils.ts              # Class name merging (clsx + tailwind-merge)
│
├── styles/                   # Styling tokens & global CSS
│   ├── globals.css           # Tailwind base, resets, focus rings, scrollbar
│   └── tokens.css            # Centralized CSS variables (colors, typography, motion)
│
├── types/                    # Core TypeScript domain models & interfaces
│   └── index.ts              # User, Subject, Exam, StudySession, Metrics
│
└── test/                     # Testing infrastructure
    ├── metrics.test.ts       # Mathematical validation for PRD calculations
    ├── navigation-routing.test.tsx # App rendering & routing tests
    ├── setup.ts              # Test environment setup (jest-dom cleanup)
    └── ui-components.test.tsx # Reusable UI components & ErrorBoundary tests
```

---

## 4. Architectural & Visual Principles (Phase 1 Refinement)

1. **Academic Intelligence Cockpit Visual Language**:
   - Deep midnight navy / graphite cockpit background (`#080c14`), slightly elevated blue-slate surface (`#0e1420`), and academic cobalt accents (`#3b82f6`).
   - Restrained borders (`#1e2c44`), thin dividers, and controlled elevation levels (`shadow-xs` to `shadow-lg`, subtle cobalt glow).
   - Authoritative monospace tabular figures (`JetBrains Mono`) for all key performance indicators (`0m`, `83.4%`, `4h 32m`).
   - Minimal vector brand identity combining a stylized "Q" with an angular tracking trajectory.
2. **Deterministic & Isolated Analytics Engine**: All mathematical formulas reside exclusively in `src/lib/metrics.ts`. UI components never invent ad-hoc calculations.
3. **Honest Data Presentation**: Never insert fabricated or fake numbers (e.g. `83.4%` or `4h 32m`) into empty states. If data does not exist, display honest placeholders (`0m`, `0`, `N/A`, `N/A`) and guiding empty states.
4. **WCAG 2.2 AA Accessibility**: Semantic HTML5 elements (`<header>`, `<aside>`, `<nav>`, `<main>`, `<section>`), visible focus indicators (`:focus-visible`), high contrast text ratios, reduced-motion compliance (`@media (prefers-reduced-motion)`), and keyboard-friendly controls.
5. **Mobile-First Layout & 1440px Boundary**: Fluid layouts verifying across breakpoints: 320px, 375px, 390px, 430px, 768px, 1024px, 1280px, and 1440px+. Content container constrained to `max-w-[1440px]`.

---

## 5. State-Management Strategy

* **Local UI State Stays Local**: Form drafts, active tabs, modal visibility, and dimension filter toggles are managed using standard React `useState` and `useMemo`.
* **Zero Premature Global State**: No external global stores (Redux, Zustand, MobX) are introduced in Phase 0.
* **Server State Boundary**: In future phases, server-persisted state will be handled via dedicated API/service client hooks (or TanStack Query) ensuring clean caching and server revalidation.

---

## 6. Routing Strategy

QTracker utilizes React Router with standard URL paths:

### Main Workspace Routes (Protected by `AppShell`)
- `/` → Redirects to `/dashboard`
- `/dashboard` → `DashboardPage`
- `/log` → `LogSessionPage`
- `/analytics` → `AnalyticsPage`
- `/history` → `HistoryPage`
- `/inbox` → `InboxPage`
- `/profile` → `ProfilePage`
- `/settings` → `SettingsPage`

### Reserved Authentication Routes (Standalone Shells)
- `/login` → `LoginPage`
- `/signup` → `SignupPage`
- `/forgot-password` → `ForgotPasswordPage`
- `/verify` → `VerifyPage`

### Error & Fallback Routes
- `*` → `NotFoundPage` (Accessible 404 handler)
- Top-level `ErrorBoundary` catching uncaught runtime exceptions.

---

## 7. Domain Model Overview

### Entities & Relationships

```
+-----------------------------------------------------------+
|                          User                             |
|  id: string, displayName: string, timezone: string        |
+-----------------------------+-----------------------------+
                              |
       +----------------------+----------------------+
       | 1..*                                        | 0..*
+------v---------------------+                +------v---------------------+
|          Subject           |                |            Exam            |
| id: string, name: string   |                | id: string, name: string   |
| status: 'active'|'archived'|                | status: 'active'|'archived'|
+--------------+-------------+                +--------------+-------------+
               |                                             |
               | 1                                           | 0..1 (OPTIONAL)
               +----------------------+----------------------+
                                      |
                               +------v---------------------+
                               |        StudySession        |
                               | id: string                 |
                               | subjectId: string          |
                               | examId: string | null      |
                               | studyDate: string (ISO)    |
                               | durationMinutes: number    |
                               | targetQuestions?: number   |
                               | correctQuestions?: number  |
                               | wrongQuestions?: number    |
                               | skippedQuestions?: number  |
                               | notes?: string             |
                               +----------------------------+
```

### Critical Domain Rules:
1. **Exam is strictly optional**: A study session is 100% valid with `examId = null`.
2. **Attempted vs Outcome Total**:
   - `Attempted = Correct + Wrong`
   - `Outcome Total = Correct + Wrong + Skipped`
3. **Period Accuracy Aggregation**:
   - $\text{Period Accuracy} = \frac{\sum \text{Correct}}{\sum \text{Attempted}} \times 100$
   - Never average daily percentages; aggregate numerators and denominators first to weight by volume.
4. **Accuracy When Attempted is 0**:
   - Returns `null` (displayed as `N/A` in the UI), preserving analytical honesty.

---

## 8. Testing Strategy

The test architecture uses **Vitest** and **React Testing Library**:

1. **Unit Testing (`src/test/metrics.test.ts`)**:
   - PRD benchmark test cases (e.g. 100 target, 72 correct, 18 wrong, 10 skipped → 90 attempted, 80% accuracy, 90% completion).
   - Zero attempts yielding `null` / `N/A`.
   - Study time with zero questions.
   - Weighted period accuracy verification.
   - Isolated velocity and rate calculators.

2. **UI Component Testing (`src/test/ui-components.test.tsx`)**:
   - Button interactive clicks, disabled states, loading indicators.
   - Input labeling, ARIA attributes, error presentation.
   - Stat KPI cards with trend indicators.
   - ErrorBoundary catching rendering faults without leaking stack traces.

3. **Integration & Navigation Testing (`src/test/navigation-routing.test.tsx`)**:
   - Routing to dashboard, log session, analytics, history, and inbox.
   - Verifying empty dashboard renders honest empty states (`0m`, `N/A`).
   - 404 handling.

---

## 9. Security Principles

1. **Defense-in-Depth**: Client-side validation is accompanied by strict server-side validation contracts.
2. **No Secret Tokens in LocalStorage**: Authentication tokens must not be stored in unencrypted browser storage.
3. **Safe Error Handling**: Application error boundaries never display raw stack traces, SQL errors, or internal system paths to users.
4. **Ownership Verification**: All user-owned data records (`StudySession`, `Subject`, `Exam`, `Notification`) belong strictly to `user_id`.

---

## 10. Backend Persistence Architecture (Phase 2: Supabase + PostgreSQL)

QTracker implements real, persistent data storage via **PostgreSQL** managed by **Supabase**.

### 10.1 Relational Architecture & Storage Tables
The relational schema comprises 6 primary tables:
1. `profiles`: Public student identity mapped directly to `auth.users(id)`. Stores display name and user timezone.
2. `subjects`: Fundamental academic tracking entity with soft-archive lifecycle (`status: 'active' | 'archived'`).
3. `exams`: Optional entrance examination stream (`status: 'active' | 'archived'`, optional `target_date`).
4. `study_sessions`: Chronological study activity and question outcome ledger with strict validation constraints (`duration_minutes > 0`, non-negative question counts).
5. `notifications`: Persistent alert and system event stream.
6. `notification_preferences`: Student-configured alert toggles and delivery settings.

### 10.2 Defense-in-Depth Ownership & Cross-Ownership Security
To ensure student academic isolation:
- **Row Level Security (RLS)** is enabled on all tables with explicit `SELECT`, `INSERT`, `UPDATE`, and `DELETE` policies asserting `auth.uid() = user_id` (or `auth.uid() = id` on `profiles`).
- **Composite Foreign Key Ownership**: `study_sessions` enforces relational cross-ownership via composite constraints:
  - `FOREIGN KEY (subject_id, user_id) REFERENCES subjects(id, user_id) ON DELETE RESTRICT`
  - `FOREIGN KEY (exam_id, user_id) REFERENCES exams(id, user_id) ON DELETE RESTRICT`
  This mathematically guarantees that a session cannot reference another user's subject or exam.
- **Historical Integrity & Soft Archival**: Study sessions retain their subject and exam relationships permanently. Subjects and exams are soft-archived rather than hard-deleted. Hard-deleting an exam or subject that is referenced by any study session is blocked at the database engine level (`ON DELETE RESTRICT`, patched in migration `20261007000001_fix_exam_session_delete_behavior.sql`).
- **Anonymous Write Protection**: Service methods block anonymous or unauthenticated write mutations before network dispatch.

### 10.3 Service Layer & Persistence Boundary
Components interact exclusively with domain services located in `src/services/`:
- `subjects.ts`: `listSubjects`, `createSubject`, `updateSubject`, `archiveSubject`
- `exams.ts`: `listExams`, `createExam`, `updateExam`, `archiveExam`
- `studySessions.ts`: `listStudySessions`, `getStudySession`, `createStudySession`, `updateStudySession`, `deleteStudySession`
- `notifications.ts`: `listNotifications`, `markNotificationRead`, `markAllNotificationsRead`, `getNotificationPreferences`, `updateNotificationPreferences`
- `profile.ts`: `getProfile`, `updateProfile`
- `errors.ts`: Maps raw PostgREST/Postgres error codes (e.g. `23505`, `23503`, `23514`) into safe, user-facing domain messages without leaking database internals.

### 10.4 Timezone Strategy
- **Calendar Dates (`DATE`)**: Study dates and exam targets use ISO calendar date representation (`YYYY-MM-DD`). Calendar study days are evaluated against the student's configured timezone (`profiles.timezone`), preventing UTC day-boundary drift.
- **Server Timestamps (`TIMESTAMPTZ`)**: Audit timestamps (`created_at`, `updated_at`, `read_at`) record exact UTC moments with timezone awareness.

### 10.5 Migration & Schema Reproducibility
- All schema objects, indexes, triggers, constraints, and RLS policies are tracked in declarative SQL migrations under `supabase/migrations/`.
- Automated PostgreSQL triggers (`set_updated_at`, `handle_new_user`) ensure timestamp freshness and profile provisioning on auth identity creation.

---

## 11. Authentication & Onboarding Architecture (Phase 3 & P0 Hardening)

QTracker implements genuine, isolated student authentication via **Supabase Auth** supporting both Email/Password (including Gmail) and **Continue with Google** OAuth.

### 11.1 Identity Flow
```text
Supabase Auth Identity (auth.users)
        ↓
authenticated user.id (auth.uid())
        ↓
profiles.id (public.profiles)  <-- Provisioned via handle_new_user() trigger
        ↓
user-owned subjects / exams / study_sessions
        ↓
personal QTracker workspace
```

- **Frontend Environment**: Browser client operates with standard public parameters (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`). The service-role key is never exposed.
- **Client Session Lifecycle**: Official Supabase session mechanisms are used (`persistSession: true`, `autoRefreshToken: true`, `detectSessionInUrl: true`). No custom tokens are placed in localStorage.
- **Auth State Listener**: A centralized subscription to `supabase.auth.onAuthStateChange` synchronizes `SIGNED_IN`, `SIGNED_OUT`, `TOKEN_REFRESHED`, and `USER_UPDATED` events without multi-listener churn.

### 11.2 Route Protection Matrix & Boot Isolation
- **Loading State Scoping**:
  - `isLoading` strictly denotes **initial boot session resolution** on application startup.
  - Action mutations (`signIn`, `signUp`, `signOut`, `signInWithGoogle`) **never** mutate `isLoading`. This prevents `<PublicOnlyRoute>` from unmounting active authentication forms during submission, ensuring user inputs and error alerts are never wiped out.
- **Protected Routes**: `/dashboard`, `/log`, `/analytics`, `/history`, `/inbox`, `/profile`, `/settings`.
  - Unauthenticated requests are intercepted by `<ProtectedRoute>`, displaying `<AuthLoadingScreen>` during initial boot and redirecting unauthenticated visitors to `/login` with target path preserved in navigation state.
- **Public-Only Auth Routes**: `/login`, `/signup`, `/forgot-password`, `/verify`.
  - Authenticated visitors are intercepted by `<PublicOnlyRoute>` and redirected to their intended destination or `/dashboard`.
- **Password Recovery Route**: `/update-password` processes recovery tokens and invokes `updatePassword()`.

### 11.3 Signup & Login State Machines
1. **Signup State Machine**:
   - `form`: Standard aspirant registration form. Supports display name, email (any RFC 5322 address, including Gmail), password, confirm password (with password visibility toggles), and detected timezone.
   - `isSubmitting`: Disables inputs and button, shows spinner. On error, fields (`displayName`, `email`) remain strictly preserved, passwords are safe-cleared, and clear mapped error messages are displayed with `aria-live`.
   - `verification_pending` (Case B): If email confirmation is required, the view transitions to a persistent confirmation card displaying the registered email, resend verification button, and a direct button to proceed to Sign In.
   - `redirecting` (Case A): If immediate session is established, displays confirmation indicator and transitions directly to `/dashboard`.
2. **Login State Machine**:
   - `email` and `password` with password visibility eye toggle.
   - On error: Email is preserved; password is safe-cleared. Mapped error messages (e.g. "Incorrect email or password.", "Please verify your email before signing in.") are displayed with `role="alert"` and `aria-live="polite"`.
   - If error indicates unconfirmed email, a direct button to `/verify` with prefilled email is provided.

### 11.4 Google OAuth Integration ("Continue with Google")
- Integrated via `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, queryParams: { access_type: 'offline', prompt: 'select_account' } } })`.
- Handled gracefully if provider is disabled or unconfigured in Supabase dashboard ("Google sign-in is temporarily unavailable. Please try email and password.").
- **OAuth User Provisioning (Migration 20261007000004)**:
  `handle_new_user()` extracts `display_name` from `COALESCE(raw_user_meta_data->>'display_name', raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', 'Aspirant')`, ensuring Google sign-ins automatically populate the student's profile.
- **Identity & Account Linking**:
  Supabase Auth natively manages identity linking by verified email address when email confirmation is enabled, ensuring Google and Email/Password authentications for the same student point to the identical canonical `auth.users.id`. Manual client-side account merging is strictly forbidden.

### 11.5 Apple OAuth Feasibility
- Supabase officially supports Sign in with Apple for web applications.
- Enabling Apple OAuth requires Apple Developer account configuration:
  1. Services ID (App ID with "Sign In with Apple" capability enabled).
  2. Apple Key (.p8 file) and Key ID.
  3. Apple Team ID.
  4. Configuration in Supabase Dashboard -> Authentication -> Providers -> Apple.
- In accordance with Phase 7 requirements, Apple login remains disabled in the UI until valid developer credentials are configured.

### 11.6 Security & RLS Complementarity
Frontend authentication state complements, but never replaces, database Row Level Security. All SQL queries and mutations are evaluated by PostgreSQL against `auth.uid() = user_id`. An anonymous user or forged client payload cannot read or mutate academic data.


---

## 12. Analytics Engine & Visualization Architecture (Phase 4)

Phase 4 transforms QTracker from a purely observational persistence layer (`Record → Store`) into a complete analytical cockpit (`Record → Measure → Analyse → Visualise`).

```text
StudySession (canonical persisted source)
      ↓
filter by period (Today, 7d, 30d, Custom, All Time)
      ↓
filter by dimensional scope (Subject, Exam, Subject + Exam)
      ↓
aggregate raw values (numerators & denominators)
      ↓
calculate canonical metrics (metrics.ts)
      ↓
AnalyticsResult (types/analytics.ts)
      ↓
Dashboard & Analytics Visualizations
```

### 12.1 Canonical Metric Formulas

All metrics are evaluated strictly against the QTracker PRD specifications:

| Metric | Mathematical Formula | Handling When Undefined / Zero |
| :--- | :--- | :--- |
| **Attempted Questions** | `Correct + Wrong` | Skipped questions are non-attempts. |
| **Period Accuracy** | `total_correct / total_attempted × 100` | If `Attempted = 0`, returns `null` (`N/A`). Never displays `0%`. |
| **Attempt Rate** | `Attempted / Target × 100` | If Target is missing or 0, returns `null` (`N/A`). |
| **Target Completion** | `total_attempted / total_target × 100` | Capped at 100% for display. If Target is 0/null, returns `null`. |
| **Wrong Rate** | `Wrong / Attempted × 100` | If `Attempted = 0`, returns `null`. |
| **Skip Rate** | `Skipped / (Correct + Wrong + Skipped) × 100` | If total outcomes = 0, returns `null`. |
| **Velocity (Questions/Hour)** | `Attempted / (Study Minutes / 60)` | If Study Minutes = 0, returns `null` (`N/A`). |
| **Correct Questions/Hour** | `Correct / (Study Minutes / 60)` | If Study Minutes = 0, returns `null` (`N/A`). |
| **Study Time** | `sum(duration_minutes)` | Integer minutes. |
| **Active Study Days** | `count(distinct study_date)` | Multiple sessions on the same academic date evaluate as 1 active day. |

### 12.2 The Weighted Aggregation Rule
Never average session-level percentages. Session-level percentages introduce heavy sample bias:
- **Incorrect**: `(90% + 0%) / 2 = 45%`
- **Correct**: `(90 + 0) / (100 + 10) × 100 = 81.82%`
Both the summary layer and dimensional breakdowns compute aggregates by summing numerators and denominators first before evaluating ratios.

### 12.3 Time Dimensions & Calendar Semantics
- **Today**: Current academic date (`YYYY-MM-DD`). Comparison: yesterday.
- **7 Days**: Last 7 calendar days (`[today - 6, today]`). Comparison: previous 7 calendar days (`[today - 13, today - 7]`).
- **30 Days**: Last 30 calendar days (`[today - 29, today]`). Comparison: previous 30 calendar days (`[today - 59, today - 30]`).
- **Custom Range**: User-specified `startDate` and `endDate` where `startDate <= endDate`. Evaluates against an equivalent-duration preceding period (`[start - diffDays, start - 1]`).
- **All Time**: Entire historical ledger. Returns `hasComparison: false`.

Calendar date comparisons operate on standard ISO date strings (`YYYY-MM-DD`) without UTC conversion to prevent academic day-boundary shifting.

### 12.4 Dimensional Scope & "No Exam" Handling
- **Subjects**: Every session belongs to a subject.
- **Exams (Strictly Optional)**: `exam_id = null` represents general study activity and is categorized as first-class **"No Exam"**. QTracker never creates fake exam records or fake IDs.
- **Filtering**: Filters support combinations (e.g., `30 Days + Physics + No Exam` or `7 Days + Chemistry + NEET PG`).

### 12.5 Time-Only Sessions
Sessions recording only `duration_minutes` without question counts contribute to:
- Study time
- Session count
- Active study days
- Daily study-time volume bars
They explicitly return `null` (`N/A`) for accuracy, question velocity, and target completion without fabricating 0% metrics.

### 12.6 Period Comparison Semantics
- **Study Time & Question Volume**: Relative percentage change `((current - prev) / prev) × 100`.
- **Accuracy**: Absolute **percentage-point change** (`current.accuracy - prev.accuracy` expressed as `±X.X pp`).
- **Zero Baselines**: Handled safely without division-by-zero errors.

### 12.7 Visualization Architecture
All charts are custom, lightweight, accessible SVG components tailored to the Academic Performance Cockpit design tokens:
1. `AccuracyTrendChart`: Continuous SVG curve with time-only session indicators, grid lines, floating tooltips, and screen-reader data table fallbacks.
2. `StudyTimeTrendChart`: Daily duration bar chart with baseline dots for inactive days and tooltip durations.
3. `QuestionOutcomeComposition`: Proportional stacked bar (Emerald = Correct, Rose = Wrong, Slate = Skipped) with 3 key metric breakdown cards.
4. `AccuracyVolumeRelationshipChart`: Dual-axis correlation comparing question attempts with accuracy curve, accompanied by a neutral non-causal disclaimer.
5. `SubjectPerformanceMatrix`: Tabular breakdown with effort allocation bars, attempt volume, weighted accuracy, and velocity, sorted by study time descending.
6. `ExamPerformanceMatrix`: Comparative stream allocation including first-class "No Exam" category.
7. `PeriodComparisonBadge`: Consistent contextual trend badge (`+6.4 pp vs prior`, `+18.5% vs prior`).

---

## 13. Intelligent Alert Engine Architecture (Phase 5)

Phase 5 introduces a controlled academic observation layer:

```text
Record
   ↓
Measure
   ↓
Analyse
   ↓
Visualise
   ↓
Detect meaningful change
   ↓
Notify
```

### 13.1 Core Product Principle: Observation Without Coaching
QTracker answers: **"Has something meaningfully changed in how I am studying?"**
It strictly does **not** answer: *"What should I do about it?"*

The system surfaces factual, neutral observations (e.g., *"Accuracy decreased by 9.4 percentage points across the latest three sessions."*). It does not provide coaching, study advice, motivational cheerleading, or prescriptive study plans.

### 13.2 Canonical Alert Rules & Thresholds

| Rule | Metric & Condition | Comparison Windows | Minimum Data Requirements |
| :--- | :--- | :--- | :--- |
| **Rule A: Accuracy Decline** | Weighted accuracy decline $\ge 8.0$ percentage points | Latest 3 valid sessions vs immediately preceding 3 sessions | $\ge 6$ total chronological sessions; $\ge 30$ attempts in current window; $\ge 1$ attempt in baseline |
| **Rule B: Study-Time Decline** | Total study minutes decline $\ge 25.0\%$ | Current 7-day period vs previous 7-day period | Baseline has $\ge 3$ active study days; baseline minutes $> 0$ (no divide-by-zero) |
| **Rule C: Question-Volume Decline** | Attempted questions decline $\ge 25.0\%$ (`Attempted = Correct + Wrong`) | Current 7-day period vs previous 7-day period | Baseline attempts $> 0$; skipped questions strictly excluded from attempt counts |
| **Rule D: Consistency Decline** | Current active days $\le$ Baseline active days $- 2$ | Current 7-day period vs previous 7-day period | Evaluated using distinct calendar dates; multiple sessions on same date count as 1 day |

### 13.3 Mathematical Aggregation & Weighted Accuracy
Rule A adheres strictly to the canonical weighted aggregation principle:
$$\text{Baseline Accuracy} = \frac{\text{Baseline Correct}}{\text{Baseline Attempted}} \times 100$$
$$\text{Current Accuracy} = \frac{\text{Current Correct}}{\text{Current Attempted}} \times 100$$
$$\text{Decline} = \text{Baseline Accuracy} - \text{Current Accuracy} \ge 8.0\text{ pp}$$

Simple averages of session percentages are forbidden to avoid sample size distortion.

#### Time-Only Session Semantics in Accuracy Windows (Phase 5.1)
QTracker supports valid study sessions containing duration but no question data (`correct`, `wrong`, `skipped` are `null`).
1. **Chronological Participation**: Time-only sessions are valid chronological study sessions and participate directly in the latest 3-session current and 3-session baseline windows (`sorted.slice(-3)` and `sorted.slice(-6, -3)`). Evaluators **never** silently skip over time-only sessions to find question-bearing sessions.
2. **No Data Fabrication**: Missing question fields are never fabricated or treated as zero attempts, zero accuracy, or wrong answers.
3. **Outcome Aggregation**: In mixed windows containing both time-only and question-bearing sessions, the engine aggregates question attempts strictly from sessions that have question data.
4. **Sufficiency Gate**: If the resulting current window contains $< 30$ total attempted questions (or baseline has $< 1$ attempt), Rule A evaluates to `null` (no alert emitted).

### 13.4 Deterministic Deduplication & Concurrency-Safe Identity (Phase 5.1)
Alert identity is defined **strictly and exclusively** by the deterministic alert fingerprint (`alert_fingerprint`):
- **Rule A**: `accuracy_decline:<baseline_session_ids>:<current_session_ids>`
- **Rules B, C, D**: `<rule_type>:<prev_start>_<prev_end>:<curr_start>_<curr_end>`

#### `related_date` is Metadata, Not Identity
In Phase 5.1, the previous overly broad `(type, related_date)` suppression rule was completely removed. `related_date` is metadata used for chronological sorting, filtering, and inbox grouping. Multiple distinct observations on the same calendar date (e.g., when a student logs a new session creating a new distinct 3-session accuracy window) have different fingerprints and are preserved legitimately.

#### User-Scoped Uniqueness & Concurrency Safety
Idempotency is enforced at the database boundary via a user-scoped partial unique index:
```sql
CREATE UNIQUE INDEX idx_notifications_user_fingerprint
  ON public.notifications(user_id, alert_fingerprint)
  WHERE alert_fingerprint IS NOT NULL;
```
- **User Scoping**: Evaluated per `user_id`. Identical fingerprints generated by different users (User A and User B) do not collide.
- **Race Condition Resilience**: If simultaneous session completions evaluate alerts concurrently, PostgreSQL enforces uniqueness atomically. The notification repository intercepts duplicate key errors (code `23505`) specifically associated with `idx_notifications_user_fingerprint` / `alert_fingerprint` and treats them as expected idempotent outcomes (`{ data: null, error: null }`). All unrelated unique violations (e.g. primary key conflicts) are propagated normally.
- **Non-Fatal Idempotency**: Alert deduplication never throws an uncaught error or causes study session persistence to fail.

### 13.5 Notification Persistence & Evidence Serialization
Alerts persist to the existing `notifications` table (`id`, `user_id`, `type`, `title`, `body`, `severity`, `related_date`, `alert_fingerprint`, `read_at`, `created_at`):
- **Severity**: Deliberately restricted to `'info'` (calm, non-alarmist).
- **Embedded Evidence**: Structured JSON evidence is safely serialized within a comment block in the notification body (`<!-- qtracker:evidence:... -->`), allowing the UI to render structured baseline vs. current metrics without schema changes.
- **Preferences**: Respects student preferences in `notification_preferences` (`accuracy_alerts`, `time_alerts`, `volume_alerts`, `consistency_alerts`).

### 13.6 Non-Blocking Resilience
Alert processing is completely non-blocking:
1. When a user creates a study session, the session row is committed to PostgreSQL first.
2. Alert evaluation is executed asynchronously in a non-blocking handler.
3. If alert evaluation encounters an error or timeout, the study session remains persisted and the error is logged without failing the user's action.

### 13.7 Privacy & Scope
- **In-App Only**: No external notification channels (no email, SMS, push notifications, or permission popups).
- **Tenant Isolation**: Existing RLS isolation remains intact; the migration defensively ensures the notifications insert policy (`notifications_insert_own`) exists (`auth.uid() = user_id`). No cross-user or external data visibility.
- **Future Server-Side Worker Path**: Pure rule evaluators (`evaluateAccuracyDecline`, `evaluateStudyTimeDecline`, etc.) take pure session arrays and reference dates, enabling seamless extraction into Supabase Edge Functions or background cron jobs without rule modification.

---

## 14. Performance History & Drill-Down Architecture (Phase 6)

Phase 6 upgrades QTracker's history view into an **Academic Performance Cockpit investigation workspace**.

```text
Performance Overview (Phase 4)
        ↓
Filtered Historical Ledger (Phase 6)
        ↓
Session Drill-Down Detail Drawer (Phase 6)
        ↓
In-Place Data Quality Corrections (Phase 6)
        ↓
Analytics & Dashboards Automatically Reflect Updated Source Data
```

### 14.1 Preserved Canonical Data Model
- `StudySession` (`study_sessions` PostgreSQL table) remains the single source of truth.
- No secondary history database, no duplicated analytics tables, no manually stored derived metrics.
- Derived values (accuracy, velocity, target completion, pacing) are calculated on-demand using the canonical metric engine (`src/lib/metrics.ts`).

### 14.2 Composable Advanced Filtering
Filters apply simultaneously across the user's canonical session set:
1. **Date Range**:
   - `today`: Current academic date (`YYYY-MM-DD`).
   - `7d`: Rolling last 7 days (`[today - 6, today]`).
   - `30d`: Rolling last 30 days (`[today - 29, today]`).
   - `custom`: User-specified `startDate` and `endDate` (`[customStartDate, customEndDate]`).
   - `all_time`: Unfiltered historical timeline.
2. **Subject**: All subjects or filtered to individual subject ID.
3. **Exam Stream**: All exams, individual exam ID, or first-class **"No Exam"** (`exam_id = null`).
4. **Session Characteristics**:
   - `time_only`: Sessions without question activity (`attempted = 0`).
   - `has_questions`: Sessions with recorded question outcomes (`attempted > 0`).
   - `has_target`: Sessions with an explicit target goal (`targetQuestions !== null`).
   - `has_accuracy`: Sessions with computable accuracy.
5. **Search Query**: Case-insensitive substring matching against session `notes`, `subject.name`, and `exam.name`.
6. **Active Filter Context & Reset**: Active filters display as interactive badge pills with individual removal. A global "Clear all filters" resets state to defaults. If active filters match 0 records, an informative filtered empty state is displayed rather than the initial ledger empty state.

### 14.3 Deterministic Sorting Hierarchy
Sorting enforces a multi-tier tie-breaking hierarchy to prevent UI jitter between renders:
$$\text{Primary Sort Field} \longrightarrow \text{Study Date} \longrightarrow \text{Created At} \longrightarrow \text{Session ID}$$
- Supported primary fields: `date`, `duration`, `attempted`, `accuracy`.
- Directions: ascending and descending.

### 14.4 Analytical Filtered Summary Strip
The workspace features a compact KPI summary strip computing metrics across the currently filtered subset:
- Reuses `aggregatePeriodSummary()` from `src/lib/metrics.ts`.
- **The Weighted Aggregation Rule**: Always sums numerators and denominators first before evaluating ratios. Never averages session-level percentages.
- Displays sessions count, total study duration, active study days, attempted questions, weighted accuracy, and questions/hour velocity. For time-only subsets, accuracy and velocity cleanly display `—` without fabricating 0%.

### 14.5 Session Drill-Down (`SessionDetailDrawer`)
Selecting any session opens a slide-over audit drawer:
- Displays full canonical metrics computed via `computeMetrics()`: duration, accuracy, attempted, pacing velocity (questions/hr and correct questions/hr), and target met percentage.
- Breaks down raw counts: Correct (Emerald), Wrong (Rose), Skipped (Slate), and Target.
- Renders full session notes and metadata (Session ID, creation timestamp, last updated timestamp).
- Accessible keyboard interaction: Escape key to dismiss, aria dialog labeling.

### 14.6 Safe In-Place Session Corrections (`SessionEditModal`)
Enables students to correct logged sessions directly:
- Supported fields: `studyDate`, `subjectId`, `examId` (with seamless "No Exam" toggle), `durationMinutes`, `targetQuestions`, `correctQuestions`, `wrongQuestions`, `skippedQuestions`, and `notes`.
- **Live Metrics Cockpit Preview**: Dynamically recomputes attempted questions, accuracy, and pacing velocity in real time as the student inputs values.
- **Strict Validation**: Duration must be $> 0$; question counts must be $\ge 0$; study date is required.
- **Data Integrity & RLS**: User ownership is preserved (`auth.uid() = user_id`); client cannot reassign `user_id`. Subject and exam ownership enforced via foreign keys and RLS policies.
- **Reactive Propagation**: Successful updates update local state immediately, which instantly cascades to recalculate history filters, summary strips, and downstream analytics.

### 14.7 Data Loading Strategy & Deliberate Limitations
- **Current Strategy**: In-memory client-side filtering and deterministic sorting over the student's study session set loaded via `listStudySessions()`.
- **Tradeoff Rationale**: For student study volumes (hundreds to low thousands of sessions), loading raw sessions once provides instant sub-millisecond filtering, zero network chatter on keystroke search, and zero server round-trips when adjusting ranges.
- **Pagination Boundary**: Avoids premature server-side cursor/pagination infrastructure for single-user workloads while maintaining strict memory and rendering efficiency.

### 14.8 Hard Session Deletion & Integrity
For instances where a session record was recorded erroneously, QTracker provides a verified, persisted deletion path:
```text
History Table / Detail Drawer Action
        ↓
Explicit Confirmation Dialog
        ↓
deleteStudySession(id)
        ↓
Supabase DELETE: .from('study_sessions').delete().eq('id', id).eq('user_id', userId)
        ↓
PostgreSQL RLS Policy: study_sessions_delete_own (auth.uid() = user_id)
        ↓
Successful Persistence ({ data: true, error: null })
        ↓
Local State Eviction: setSessions(prev => prev.filter(s => s.id !== id))
        ↓
Immediate Cascade: Active filters, summary strip KPIs, and drawer closure
```
- **Security & Authorization**: User identity is derived strictly from authentication context (`requireAuthenticatedUserId`). Client cannot supply foreign `user_id`. RLS enforces `auth.uid() = user_id`.
- **Failure Resilience**: If database deletion fails (e.g., connection lost or permission denied), the local session state is preserved intact, no partial-success illusion occurs, and a human-readable domain error alert is surfaced.
- **Historical Integrity Contract**: Unlike subjects and exams (which use `ON DELETE RESTRICT` and soft-archive semantics so historical logs are never orphaned), study sessions are the leaf-level recorded events. Deletion removes the erroneous canonical record and cascades immediately to recalculate derived analytics upon next fetch or state update.

---

## 15. Progressive Web App (PWA) Foundation & Application Shell Architecture

### 15.1 Architectural Model

In Phase 7.0, QTracker transforms into an installable Progressive Web App (PWA) application shell. The architecture strictly isolates the static application shell from private academic data:

```text
                          Browser Environment
                                   ↓
                       QTracker Web Application
                                   ↓
                         PWA Application Shell
             ┌─────────────────────┴─────────────────────┐
             │                                           │
      Web App Manifest                             Service Worker
      - Standalone display                         - App shell precache
      - Midnight navy (#0b0f19)                    - Static assets only
      - High-res & maskable icons                  - Fonts runtime cache
                                   │
                     Authentication & Data Boundary
                                   │
                                   ↓
                            Supabase Client
                      (Auth Tokens / PostgreSQL / RLS)
```

### 15.2 Service Worker Responsibilities & Precache Scope

The QTracker Service Worker is managed via `vite-plugin-pwa` (Workbox) with the following responsibilities:
- **Application Shell Resilience**: Precaches build assets (`index.html`, JavaScript bundles, compiled CSS, local SVG/PNG icons, web manifest).
- **Instantaneous Boot**: Enables fast, resilient app startup from local disk cache without waiting for full remote network round-trips for static code.
- **Outdated Cache Pruning**: Configured with `cleanupOutdatedCaches: true` to purge stale versioned chunks immediately upon application updates.
- **Font Optimization**: Runtime cache strictly scoped to Google Fonts stylesheets (`StaleWhileRevalidate`) and Google Fonts static webfonts (`CacheFirst`, max 30 entries, 1-year expiration).

### 15.3 Critical Security Boundary: Supabase Exclusion

**Non-Negotiable Rule**: The Service Worker is strictly an **application-shell cache**, NEVER an academic-data or auth-token cache.

1. **Explicit Navigation Denylist**:
   `navigateFallbackDenylist` is configured with strict regular expressions matching:
   - `/^\/auth\/v1/`
   - `/^\/rest\/v1/`
   - `/^\/realtime\/v1/`
   - `/^\/storage\/v1/`
   - `/^\/functions\/v1/`
   - `/\.supabase\.co/`
2. **No Data Caching**:
   - Zero runtime caching rules exist for Supabase REST endpoints, database queries, study sessions, alerts, or user profile records.
   - Authentication tokens (JWTs, refresh tokens) and session cookies are never intercepted or stored in CacheStorage.
   - Supabase remains the sole, network-authoritative source of truth for all authenticated data.
3. **Multi-User Isolation**:
   - Because user data is never cached by the service worker, logging out or switching users cannot leak historical sessions, metrics, or personal notes to another student using the same device.

### 15.4 Installability & Cockpit UX

- **Manifest Configuration**:
  - Name: `QTracker`
  - Display: `standalone`
  - Theme Color: `#0b0f19` (Cockpit midnight navy)
  - Background Color: `#0b0f19`
  - Icons: `192x192`, `512x512`, and `512x512 maskable` (with safe padding against clipping on adaptive Android icons).
- **Unobtrusive Install Controls**:
  - `PWAInstallAction` in `TopNav`: Appears only when `beforeinstallprompt` is fired, disappears once installed or explicitly dismissed.
  - Dismissal persistence: Stored in `localStorage` (`qtracker_pwa_install_dismissed`) to avoid repeated nagging.
  - `PWAStatusCard` in `SettingsPage`: Displays current runtime mode (`Standalone Cockpit` vs `Browser Mode`), articulates security boundaries, and provides manual install or prompt reset controls.
- **Mobile Safe-Area Readiness**:
  - `TopNav` accommodates device notches with `pt-[env(safe-area-inset-top,0px)]`.
  - `MobileNav` and `AppShell` respect bottom navigation bars with `safe-area-inset-bottom` and `pb-[calc(4rem+env(safe-area-inset-bottom,0px))]`.

### 15.5 Deliberate Scope Limitations (Phase 7.0 Boundary)

The following capabilities are reserved for future phases:
- **IndexedDB Replication**: No second client-side database replicating server records exists.
- **Background Sync / Automatic Queued Mutations**: Uncontrolled automatic sync workers are not present.
- **Push Notifications / Background Push**: In-app notifications remain the authoritative alert channel. Push notifications are not configured.

---

## 16. Offline Drafts & Local Persistence Architecture (Phase 7.1)

### 16.1 Fundamental Data Boundary: Local Draft vs Canonical Study Session

In Phase 7.1, QTracker introduces device-resident, client-side persistence for unfinished study sessions via IndexedDB.

```text
                           Student Form Entry
                                   ↓
                         Local Draft Layer
                       (IndexedDB: qtracker_offline_db)
                       - Device-resident only
                       - Unfinished session form state
                       - Strictly isolated by userId
                                   │
                           Submission Barrier
                                   │
                     ┌─────────────┴─────────────┐
                     │                           │
               Online & Valid             Offline / Failure
                     │                           │
                     ↓                           ↓
            createStudySession()         Preserve in IndexedDB
                     ↓                           │
          PostgreSQL study_sessions              │
                     ↓                           │
           Evict Local Draft                     │
                     ↓                           │
       Analytics / Metrics / History      Prompt Student to Retry
```

**ARCHITECTURAL INVARIANT**:
$$\text{Local Draft} \neq \text{Study Session}$$

* A `StudySessionDraft` is a device-local form snapshot containing work in progress.
* Local drafts **NEVER** enter PostgreSQL automatically and **NEVER** appear in:
  * Dashboard KPIs
  * Longitudinal Analytics
  * Performance History audit logs
  * Trend alerts or notification evaluation
* Only upon explicit, successful persistence to Supabase via `createStudySession()` does a record become a canonical `StudySession` with Row Level Security.

### 16.2 IndexedDB Schema (`qtracker_offline_db`)

The local persistence layer is implemented directly using a lightweight, strongly typed native IndexedDB engine in `src/lib/draftStorage.ts`:

* **Database Name**: `qtracker_offline_db`
* **Version**: `1`
* **Object Store**: `study_session_drafts` (KeyPath: `id`)
* **Indexes**:
  * `by_user`: Index on `userId` (enables scoped tenant queries).
  * `by_user_updated`: Composite index on `['userId', 'updatedAt']` (enables reverse chronological retrieval).

#### Domain Model (`StudySessionDraft`)
```typescript
interface StudySessionDraft {
  id: string; // Unique local draft ID ('draft_<uid>_<timestamp>_<rand>')
  userId: string; // Authenticated student owner
  studyDate: string; // Academic date (YYYY-MM-DD)
  subjectId: string; // Associated subject ID
  examId: string | null; // Optional exam stream ID
  durationMinutes: number; // Study duration (minutes)
  targetQuestions: number | null; // Optional question quota
  correctQuestions: number | null; // Correct question count
  wrongQuestions: number | null; // Incorrect question count
  skippedQuestions: number | null; // Skipped question count
  notes: string; // High-yield concepts or review notes
  status: 'draft'; // Explicit draft status
  createdAt: string; // ISO creation timestamp
  updatedAt: string; // ISO last updated timestamp
}
```

### 16.3 Authentication & User-Isolation Security Boundary

Browser-local storage is subject to the client device/browser profile security model. QTracker enforces strict multi-tenant boundaries within this storage:

1. **User Scoping**:
   * Every draft operation (`saveDraft`, `getDraft`, `listDrafts`, `deleteDraft`, `clearUserDrafts`) requires an authenticated `userId`.
   * Queries strictly match against the caller's authenticated `userId`. Drafts belonging to User A are never returned to User B.
2. **Anonymous Creation Blocked**:
   * Anonymous or unauthenticated users cannot save drafts. An explicit authentication check rejects draft persistence if `userId` is empty.
3. **Account Switching & Logout Isolation**:
   * On logout or switching accounts, drafts remain keyed to the originating user in IndexedDB.
   * A newly logged-in user can only see drafts where `draft.userId === newUserId`.
4. **No Credential Caching**:
   * Supabase JWTs, refresh tokens, and session cookies are **NEVER** written to IndexedDB.
   * No service-role credentials exist anywhere in frontend code.
   * RLS remains the authoritative server-side security boundary during submission.

### 16.4 Draft Lifecycle & Form Integration

1. **Autosave with Debouncing**:
   * When a student enters values in `LogSessionPage`, form changes are observed via `useDraftManager`.
   * Autosave is debounced (700ms) to ensure continuous typing remains smooth and responsive without degrading rendering performance.
2. **Unfinished Draft Discovery & Recovery**:
   * Upon mounting `LogSessionPage`, the engine checks `getLatestDraft(user.id)`.
   * If an unfinished draft exists, an unobtrusive `DraftRecoveryBanner` appears displaying the draft date, time, subject, and duration.
   * **Resume Draft**: Populates form fields with the draft state and attaches `activeDraftId`.
   * **Discard Draft**: Permanently removes the draft from IndexedDB and dismisses the banner without disturbing form inputs.
3. **Submission Boundary (Preservation on Failure)**:
   * When the student submits the session:
     * If `createStudySession()` succeeds on the server: the local draft is evicted from IndexedDB (`clearActiveDraft()`), form fields are cleared, and success feedback is surfaced.
     * If `createStudySession()` fails (due to network disconnection, timeout, or server error): **the draft is preserved in IndexedDB** and a clear notice informs the student that their draft is safely stored on their device and can be submitted when reconnected.
4. **Offline Status Awareness**:
   * `DraftStatusIndicator` displays real-time connectivity status:
     * Offline: `Offline — changes saved locally`
     * Saving: `Saving draft...`
     * Saved: `Draft saved locally at [time]`

### 16.5 Deliberate Scope Limitations (Phase 7.1 Boundary)

The following capabilities are **explicitly NOT implemented** in Phase 7.1:
- **Automatic Background Sync**: No hidden service-worker sync tasks run in the background.
- **Automatic Retry Queues**: Submissions require explicit student action.
- **Conflict Resolution Engines**: Sessions are individual recorded event logs; cross-device merging is out of scope.
- **Push Notifications / Background Push**: In-app notifications remain the authoritative alert channel.

---

## 17. Offline Submission & Reliable Synchronization (Phase 7.2)

### 17.1 Core Data Invariant & Canonical Authority

```text
IndexedDB Local Record (draft / pending_submission)
                         ≠
           Canonical StudySession (PostgreSQL)
```

1. **Supabase PostgreSQL is Authoritative**:
   * A local study session record is **never** considered an academic study session until Supabase confirms successful persistence.
   * Only rows residing in the canonical `study_sessions` table power the Dashboard, KPI metrics, Analytics charts, Performance History ledger, and Intelligent Alert engine.
   * Local drafts and pending submissions are strictly isolated to device-resident IndexedDB storage (`qtracker_offline_db`) and never contaminate analytics or history.

2. **Explicit Submission Lifecycle**:
   ```text
   LOCAL DRAFT (editing / autosaving)
         ↓  (User explicitly clicks "Save Study Session")
   PENDING_SUBMISSION (stable client_submission_id assigned)
         ↓  (Network available & authenticated)
   CANONICAL SUPABASE INSERT (UNIQUE(user_id, client_submission_id))
         ↓  (Confirmed success / 23505 reconciled)
   LOCAL RECORD SAFELY EVICTED FROM INDEXEDDB
   ```

### 17.2 Idempotency Strategy & Database Uniqueness

Network connections are inherently unreliable; a request may be committed by PostgreSQL while the HTTP response is lost due to connection interruption (the classic *two-generals problem*).

To eliminate duplicate Study Sessions across retries:
1. **Stable Client Submission Identifier**:
   * A stable, collision-resistant identifier `client_submission_id` (format: `sub_<uid_prefix>_<timestamp>_<random>`) is generated **once** when transitioning a session to `pending_submission`.
   * This identifier is immutable across retries and is **never** regenerated.
2. **Server-Side Enforcement**:
   * Enforced in PostgreSQL via partial unique index:
     ```sql
     CREATE UNIQUE INDEX IF NOT EXISTS idx_study_sessions_user_client_submission_id
       ON public.study_sessions (user_id, client_submission_id)
       WHERE client_submission_id IS NOT NULL;
     ```
   * Scoped strictly to `(user_id, client_submission_id)`. Different students with equivalent IDs never collide.
   * Partial index guarantees historical records without `client_submission_id` (NULL) remain completely valid without backfill hazard.
3. **Canonical Insert Service (`createStudySession`)**:
   * Passes `client_submission_id` in the insert payload.
   * If PostgreSQL throws `23505 unique_violation` specifically against `idx_study_sessions_user_client_submission_id`, the service catches the conflict, fetches the existing canonical row, reconciles it, and returns `{ data: existingSession, error: null }`.
   * Unrelated unique violations (e.g. primary key) are preserved and propagated normally.

### 17.3 Failure Safety & Local Data Preservation

* **Rule of Non-Premature Deletion**:
  The local IndexedDB pending submission is **never** deleted until the server confirms persistence or idempotent reconciliation has succeeded.
* **Network & Transient Failures**:
  If a network timeout, gateway 504, or Supabase connection drop occurs during submission or retry, the local `pending_submission` remains in IndexedDB with its original `client_submission_id`.
* **State Survives Reloads**:
  Upon refreshing or reopening the application, any pending submissions for the authenticated user are retrieved and presented via `PendingSubmissionBanner` with an explicit "Retry submission" action.

### 17.4 Authentication & Ownership Isolation

1. **Pre-Sync Ownership Verification**:
   * Before any synchronization attempt (explicit retry or automatic reconnection trigger), the current authenticated Supabase user ID is resolved.
   * If `auth.uid() !== pendingSubmission.userId`, synchronization is strictly refused:
     `User boundary violation: Cannot synchronize session belonging to another user account.`
2. **Tenant Isolation across Logout & Account Switch**:
   * User A's pending submissions remain keyed to User A in IndexedDB.
   * If User B logs into the same browser, User B queries IndexedDB exclusively for `userId === User B`. User A's records remain untouched and invisible.
   * When User A logs back in, User A's pending submissions are immediately restored and eligible for sync.

### 17.5 Application-Controlled Synchronization Boundary

* **No Service Worker Synchronization**:
  Background Sync API and service-worker request interception are strictly excluded. The service worker remains dedicated solely to application shell caching (Phase 7.0).
* **Controlled Automatic Trigger**:
  When transitioning from offline to online (`useOnlineStatus`), the application checks for pending submissions belonging to the active user and triggers a controlled retry without background worker threads.







