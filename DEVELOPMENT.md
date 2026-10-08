# QTracker — Developer Guide

This document outlines the development workflow, commands, and quality requirements for **QTracker**.

---

## 1. Prerequisites

- **Node.js**: v20+ or v22+
- **Package Manager**: `npm` (or `pnpm`)

---

## 2. Installation

Install all required dependencies:

```bash
# Using npm
npm install

# Or using pnpm
pnpm install
```

---

## 3. Development Server

Start the local Vite development server with Hot Module Replacement (HMR):

```bash
npm run dev
```

The application will be accessible at:
```
http://localhost:5173
```

---

## 4. Quality Commands

### Type Checking
Ensure zero TypeScript compilation errors:
```bash
npm run typecheck
```

### Linting
Run ESLint 9 across all TypeScript and React files:
```bash
npm run lint
```

### Code Formatting
Check formatting rules with Prettier:
```bash
npm run format:check
```

Format code automatically:
```bash
npm run format
```

### Testing
Execute unit and integration tests with Vitest:
```bash
# Run tests once (CI mode)
npm test

# Run tests in interactive watch mode
npm run test:watch
```

### Production Build
Generate optimized production bundles in `dist/`:
```bash
npm run build
```

Preview the production build locally:
```bash
npm run preview
```

---

## 5. Quality Gate

Before opening a pull request or promoting changes, run the full validation pipeline:

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

All 4 checks must pass with zero errors and zero warnings.

---

## 6. Supabase & PostgreSQL Setup

### Environment Configuration
1. Copy the example environment file:
   ```bash
   cp .env.example .env.local
   ```
2. Populate your client credentials from your Supabase Project Settings (API tab):
   ```env
   VITE_SUPABASE_URL=https://<your-project-id>.supabase.co
   VITE_SUPABASE_ANON_KEY=<your-public-anon-key>
   ```
> [!CAUTION]
> **Security Rule**: ONLY configure the public `anon` key in frontend `.env.local`. NEVER put the `service_role` key, database connection string, or passwords in frontend code or repository commits.

### Database Migrations
Migrations are stored declaratively in `supabase/migrations/`:
1. `supabase/migrations/20261007000000_initial_schema.sql`: Contains the initial schema, composite ownership constraints, RLS policies, triggers, and indexes.
2. `supabase/migrations/20261007000001_fix_exam_session_delete_behavior.sql`: Corrects the composite foreign key `fk_sessions_exam_ownership` to `ON DELETE RESTRICT`.

> **Historical Integrity & Archival Principle:**
> - Study sessions retain their subject/exam relationships for historical integrity.
> - Subjects and exams are soft-archived (`archiveSubject()`, `archiveExam()`) rather than hard-deleted.
> - Referenced exams cannot be hard-deleted while study sessions reference them (`ON DELETE RESTRICT`).

#### Option A: Using the Supabase CLI (Recommended for Local Dev)
```bash
# Start local Supabase containers (Docker required)
npx supabase start

# Apply migrations
npx supabase db reset

# Seed optional test development data (never run against production)
npx supabase db execute --file supabase/seed.sql
```

#### Option B: Using Supabase Cloud Dashboard
1. Create a new Supabase project in the Supabase Dashboard.
2. Navigate to **SQL Editor**.
3. Run `supabase/migrations/20261007000000_initial_schema.sql`, followed by `supabase/migrations/20261007000001_fix_exam_session_delete_behavior.sql`.
4. (Optional) Run `supabase/seed.sql` for sample testing data.

### Testing Classifications
- **Unit / Mock Verified**: Tests domain calculations, validation constraints, error mapping, authentication service methods, session lifecycle, and route security guards in Vitest with mocked Supabase client.
- **Integration Tests**: Tests service methods against the persistence boundary and React Context state updates.
- **Live Supabase Verified**: Requires a live PostgreSQL + Supabase instance (local Docker or Supabase Cloud project) configured with valid `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to execute live JWT issuance, email verification webhooks, and live PostgreSQL Row Level Security checks.

---

## 7. Authentication, Onboarding & Google OAuth (P0 Auth Hardening)

### Auth Architecture & State Machines
Authentication uses Supabase Auth with PostgreSQL Row Level Security (RLS) as the single source of truth.

1. **Boot Lifecycle vs Transient Action Loading**:
   - `AuthProvider`'s `isLoading` flag is strictly reserved for the initial session boot (`supabase.auth.getSession()` and initial `onAuthStateChange`).
   - Action mutations (`signIn`, `signUp`, `signOut`, `signInWithGoogle`) NEVER toggle `AuthProvider.isLoading`.
   - Transient loading states are managed within the respective forms (`isSubmitting`), preventing `<PublicOnlyRoute>` from unmounting and destroying user form state.

2. **Signup State Machine**:
   - `form` (Idle/Editing): Validates display name, email, password ($\ge 6$ chars), and password confirmation.
   - `isSubmitting`: Disables buttons and inputs; never silently clears entered data.
   - **Case A (Immediate Session)**: Established session routes directly to `/dashboard`.
   - **Case B (Email Verification Required)**: Transitions to a persistent confirmation card displaying the registered email, resend verification button, and a link to return to Sign In.
   - **Failure**: Preserves display name and email; clears passwords for security; displays mapped human-readable error with `role="alert"` and `aria-live="polite"`.

3. **Login State Machine**:
   - `form`: Inputs for email and password with password visibility toggle.
   - **Success**: Preserves authenticated session; redirects to intended route or `/dashboard`.
   - **Failure**: Preserves email address; clears password; displays safe mapped error message. If unverified email is detected, surfaces a direct action button to `/verify`.

4. **Centralized Error Mapping**:
   Technical Supabase/network errors are mapped to safe, student-friendly messages:
   - Invalid credentials: `"Incorrect email or password."`
   - Unverified email: `"Please verify your email before signing in."`
   - Existing account: `"An account with this email already exists. Try signing in instead."`
   - Invalid email: `"Enter a valid email address."`
   - Weak password: `"Your password does not meet the required security rules."`
   - Network failure: `"We couldn't reach QTracker. Check your connection and try again."`
   - OAuth issue: `"Google sign-in is temporarily unavailable. Please try email and password."`
   - Generic fallback: `"Something went wrong. Please try again."`

### Gmail & Email Validation
- Any syntactically valid email address adhering to standard email format (e.g., `student@gmail.com`) is accepted.
- No corporate or custom domain whitelisting is enforced.

### Google OAuth ("Continue with Google")
QTracker provides a native **Continue with Google** action on both Login and Signup pages.

#### Live Supabase Configuration Checklist for Google OAuth:
1. **Google Cloud Console**:
   - Create a project at [Google Cloud Console](https://console.cloud.google.com/).
   - Navigate to **APIs & Services > Credentials**.
   - Create an **OAuth 2.0 Client ID** (Application type: *Web application*).
   - Add Authorized JavaScript Origins:
     - `http://localhost:5173` (Local dev)
     - `https://<your-supabase-project-id>.supabase.co`
     - Production origin (e.g., `https://qtracker.app`)
   - Add Authorized Redirect URIs:
     - `https://<your-supabase-project-id>.supabase.co/auth/v1/callback`
   - Obtain the **Client ID** and **Client Secret**.
2. **Supabase Dashboard**:
   - Navigate to **Authentication > Providers > Google**.
   - Enable the Google provider.
   - Paste the Google **Client ID** and **Client Secret**.
   - Navigate to **Authentication > URL Configuration**:
     - Site URL: `http://localhost:5173` (or production URL).
     - Redirect URLs: Add `http://localhost:5173/**`, `http://localhost:4173/**`.
3. **Database Migration**:
   - Apply `supabase/migrations/20261007000004_support_oauth_user_provisioning.sql` so that Google OAuth users automatically have their `display_name` populated from Google profile metadata into `public.profiles`.

### Apple OAuth Feasibility
- Supabase officially supports Sign in with Apple for web applications.
- Enabling Apple OAuth requires an Apple Developer account, Services ID, Key (.p8), and Team ID configured in Supabase.
- Apple sign-in is currently disabled in the UI until developer credentials are provided.

### Testing Authentication
```bash
# Run the comprehensive 35-test authentication suite
npx vitest run src/test/auth.test.tsx

# Run full project regression (all 264 tests)
npm test
```

---

## 8. Analytics Engine & Performance Visualizations (Phase 4)

### Dedicated Analytics Test Execution
Run the dedicated suite of 21 analytics tests:
```bash
npx vitest run src/test/analytics.test.ts
```

### Core Implementation Rules for Contributors
1. **Canonical Metric Implementation**: All aggregation math must go through `src/services/analytics.ts` (`computeAnalytics()`) and `src/lib/metrics.ts`. Never implement ad-hoc mathematical calculations inside React UI components.
2. **Weighted Aggregation Rule**: Always compute period accuracy as `total_correct / total_attempted * 100`. Never average session-level percentages.
3. **Time-Only Sessions**: Sessions with only `durationMinutes` must contribute to study time, session counts, and active days, but must yield `null` (`N/A`) for accuracy and velocity. Never invent 0% accuracy for unattempted sessions.
4. **"No Exam" Category**: Sessions without an exam (`exam_id = null`) are valid academic work. They must be categorized under "No Exam" without creating fake exam IDs or records.
5. **Observational Voice**: Analytics language must remain strictly observational and neutral. Do not implement unsolicited coaching, study recommendations, or causal claims.

---

## 9. Performance Trends & Intelligent Alert Engine (Phase 5 & 5.1)

### Dedicated Alert Test Execution
Run the dedicated suite of 44 Phase 5 & 5.1 alert tests:
```bash
npm test src/test/alerts.test.ts
```

### Core Implementation Rules for Contributors
1. **Four Canonical Alert Rules**: Implement and evaluate only the 4 canonical rules (Accuracy Decline, Study-Time Decline, Question-Volume Decline, Consistency Decline). Do not create ad-hoc or subjective rules without updating the formal PRD specification.
2. **Weighted Aggregation**: Accuracy decline strictly uses weighted accuracy (`total_correct / total_attempted * 100`) across the 3-session comparison windows. Never average session-level percentages.
3. **Neutral Observational Copy**: Alert copy must remain strictly analytical and factual (e.g., *"Accuracy decreased by 9 percentage points across the latest three sessions."*). Never include unsolicited advice, coaching, warnings, or motivational cheerleading. Severity is strictly `'info'`.
4. **Deterministic Fingerprint Generation**: Every alert candidate computes a deterministic fingerprint representing the exact underlying observation window:
   - **Rule A (Accuracy Decline)**: `accuracy_decline:<baseline_session_ids>:<current_session_ids>`
     - Formatted as `accuracy_decline:b1_b2_b3:c1_c2_c3` (IDs joined with underscores).
   - **Rule B (Study-Time Decline)**: `study_time_decline:<baseline_start>_<baseline_end>:<current_start>_<current_end>`
   - **Rule C (Question-Volume Decline)**: `question_volume_decline:<baseline_start>_<baseline_end>:<current_start>_<current_end>`
   - **Rule D (Consistency Decline)**: `consistency_decline:<baseline_start>_<baseline_end>:<current_start>_<current_end>`
5. **Deduplication Identity & `related_date`**: The fingerprint is the sole identity of an observation. `related_date` is metadata only. Do not suppress alerts merely because another alert of the same type exists on the same `related_date` if their fingerprints differ.
6. **Persistence Idempotency & Duplicate Handling**:
   - Notifications table enforces uniqueness on `(user_id, alert_fingerprint) WHERE alert_fingerprint IS NOT NULL`.
   - When a duplicate persistence attempt occurs (e.g. from concurrent workers or repeated evaluations), PostgreSQL returns error code `23505` (unique violation) specifically referencing `idx_notifications_user_fingerprint`.
   - `createNotification` checks `isAlertFingerprintUniqueViolation(error)` and returns `{ data: null, error: null }` as an expected, benign idempotent outcome strictly when the fingerprint index is violated.
   - Any unrelated PostgreSQL `23505` error (e.g. primary key duplicate or other table constraint) is NOT suppressed and propagates as a real database error.
   - Idempotency guarantees that alert evaluation never crashes or throws an uncaught error.
7. **Time-Only Session Semantics**:
   - Study sessions without question data (`durationMinutes > 0`, but `correct`, `wrong`, `skipped` are `null`) are valid chronological sessions.
   - They participate directly in the latest 3-session current and 3-session baseline windows without being skipped.
   - Question attempts are aggregated across available question-bearing sessions. Missing question fields are never fabricated.
   - If total attempts in the selected current window are $< 30$, no accuracy alert is emitted.
8. **Non-Blocking Persistence**: Alert evaluation and persistence must never block or roll back study session creation. If alert generation encounters an error or network timeout, the study session must remain persisted.
9. **In-App Scope Only**: Strictly restricted to in-app notification records. Do not introduce email, SMS, push notifications, or browser push prompts.

### Testing Idempotency & Deduplication
To verify idempotency and concurrent insertion behavior locally:
```bash
npx vitest run src/test/alerts.test.ts -t "Phase 5.1"
```
This tests:
- Distinct fingerprints on the same date both persisting.
- User-scoped isolation (User A and User B persisting the same fingerprint independently).
- Database unique constraint violation (code `23505`) on `idx_notifications_user_fingerprint` handled gracefully without failure.
- Unrelated unique constraint violations (code `23505` on `notifications_pkey`) properly propagated rather than swallowed.
- Concurrent evaluations racing on the same fingerprint where only one notification is saved and neither fails.
- Time-only session chronological inclusion and absence of silent skipping.

---

## Phase 6: Performance History & Advanced Filtering Verification

To test the Phase 6 performance history engine, composable filters, deterministic sorting, and in-place correction modal:

```bash
# Unit & integration tests for filtering logic, sorting, summaries, and mutations
npx vitest run src/test/history.test.ts

# UI component interaction tests for HistoryPage, drawer, and edit modal
npx vitest run src/test/history-ui.test.tsx

# Full test suite execution
npm test
```

### Key Behavioral Invariants Verified
1. **Composable Filtering**: Date ranges, subject selections, exam streams (including first-class "No Exam"), session characteristics, and search substrings combine without cross-contamination.
2. **Deterministic Tie-Breaking**: Sorting guarantees consistent record order using `primary field -> studyDate -> createdAt -> id`.
3. **Canonical Metrics Reuse**: Weighted accuracy, velocity, and target completion utilize `aggregatePeriodSummary` and `computeMetrics` without percentage averaging.
4. **Time-Only Session Display**: Accuracies and pacing display `—` without fabricating 0%.
5. **In-Place Corrections**: `updateStudySession` strictly validates duration and question bounds, safely updates subject/exam stream assignments, preserves user ownership, and reactively cascades into summary statistics.

---

## Phase 7.0: PWA Foundation & Installability Testing

### Overview
Phase 7.0 establishes the Progressive Web App (PWA) application shell foundation using `vite-plugin-pwa` (Workbox).

### Development vs Production PWA Behavior
- **Development (`npm run dev`)**:
  - The service worker is disabled by default to maintain fast Hot Module Replacement (HMR) and avoid cached stale development bundles.
  - Development behaves as a standard Vite React application.
- **Production (`npm run build && npm run preview`)**:
  - `VitePWA` generates `dist/sw.js`, `dist/registerSW.js`, and `dist/manifest.webmanifest`.
  - Service worker registers on window load and precaches static application shell chunks.

### How to Test the Production PWA Build Locally
1. Build the production application:
   ```bash
   npm run build
   ```
2. Serve the build via Vite preview:
   ```bash
   npm run preview
   ```
3. Open `http://localhost:4173` in Chrome, Edge, or Brave.

### Inspecting Service Worker & Cache Storage in DevTools
1. Open Chrome/Edge DevTools (`F12` or `Cmd+Option+I`).
2. Navigate to the **Application** tab.
3. Select **Service Workers** under the "Application" sidebar:
   - Verify `sw.js` is registered with scope `/`.
   - Verify status is `activated and is running`.
   - Toggle "Offline" checkbox to test application shell offline load resilience.
4. Select **Manifest**:
   - Verify `name: QTracker`, `short_name: QTracker`, `display: standalone`, `theme_color: #0b0f19`.
   - Verify 192x192, 512x512, and maskable icons load without 404s.
5. Select **Storage > Cache Storage**:
   - Inspect precached assets: `index.html`, CSS, JS bundles, and static SVG/PNG assets.
   - Verify **ZERO** entries exist for Supabase REST endpoints, auth tokens, or private sessions.

### Testing Installability
1. In supported Chromium browsers (Desktop or Android), an "Install" icon will appear in the address bar.
2. In-app install trigger: In the QTracker TopNav, when `beforeinstallprompt` fires, an unobtrusive **Install Cockpit** button appears.
3. Click "Install Cockpit" to trigger the native installation dialog.
4. After installation, verify the app launches in a standalone window without browser URL chrome.
5. In **Settings**, verify the "Application Shell & Standalone Experience" card displays the "Standalone Cockpit" badge.

### Automated Tests
Run dedicated PWA foundation and install UX test suites:
```bash
# Manifest, security boundaries, and registration resilience
npx vitest run src/test/pwa.test.ts

# Install UX, prompt handling, dismissal persistence, and Settings card
npx vitest run src/test/pwa-install.test.tsx
```

### Known Browser Environment Limitations
- **iOS / iPadOS Safari**: Safari does not support the programmatic `beforeinstallprompt` event. Installation requires tapping the Share button and selecting "Add to Home Screen". Mobile safe areas (`viewport-fit=cover`, `env(safe-area-inset-top)`, `env(safe-area-inset-bottom)`) are fully active in this mode.
- **macOS Safari**: Standalone web apps require macOS Sonoma (14+) using "Add to Dock".
- **Incognito / Private Browsing**: Browsers disable service workers and PWA installation in private mode; QTracker degrades gracefully to standard web execution.
- **Offline Limitation**: Offline creation, IndexedDB drafts, background sync, and push notifications are NOT supported in Phase 7.0. Supabase remains the authoritative data source.

---

## Phase 7.1: Offline Drafts & Local Persistence Guide

### Running QTracker Locally (Environment & PATH)
On macOS or developer workstations where Node.js / pnpm are managed through custom toolchains or IDE paths, verify your shell PATH before executing scripts:
```bash
# Add bundled IDE node / pnpm to your terminal session:
export PATH="/Users/ayushpatil5408/.gemini/antigravity-ide/bin:/Users/ayushpatil5408/.local/share/pnpm/bin:$PATH"

# Run Vite development server:
pnpm run dev

# Or preview production bundle:
pnpm run build && pnpm run preview
```

### Testing Offline Draft Behavior
1. **Start Development Server**: Run `pnpm run dev` and navigate to `http://localhost:5173/log-session`.
2. **Simulate Offline Connectivity**:
   - Open Chrome / Edge DevTools (`F12` or `Cmd+Option+I`).
   - Switch to the **Network** tab.
   - Change throttling from "No throttling" to **Offline**.
3. **Observe Form & Autosave**:
   - The header displays the status badge: `Offline — changes saved locally`.
   - Select a subject, duration, and type session notes.
   - Autosave debounces (700ms) and saves the draft to local IndexedDB.
4. **Inspect IndexedDB in DevTools**:
   - Navigate to **Application** -> **Storage** -> **IndexedDB** -> `qtracker_offline_db` -> `study_session_drafts`.
   - Inspect the stored record: contains `id`, `userId`, `notes`, question counts, and timestamps.
5. **Test Recovery & Discard**:
   - Refresh the page or navigate to `/dashboard` and back to `/log-session`.
   - Notice the `DraftRecoveryBanner` appears with `Unfinished Draft Found`, displaying the subject, duration, and timestamp.
   - Click **Resume Draft** to restore all inputs, or **Discard** to purge the local draft.
6. **Test Submission Preservation on Network Failure**:
   - While still offline, click **Save Study Session**.
   - Notice the system does NOT report fake success; it displays an error explaining the connection failed, and guarantees the draft is preserved locally.
   - Switch Network back to "No throttling" (Online) and submit again: the record persists to Supabase and the local draft is automatically deleted from IndexedDB.

### Running Automated Draft Tests
```bash
# Test IndexedDB storage engine, schema validation, and multi-user isolation
pnpm vitest run src/test/draft-storage.test.ts

# Test LogSessionPage autosave, debounce, recovery banner, and submission boundary
pnpm vitest run src/test/draft-lifecycle.test.tsx

# Test analytics and history isolation boundary
pnpm vitest run src/test/analytics-draft-boundary.test.ts

# Run the complete test suite
pnpm test
```

### Deliberate Scope Limitations

---

## Phase 7.2: Offline Submission & Reliable Synchronization Guide

### Architecture & Synchronization Overview
Phase 7.2 introduces an explicit state transition between local drafts and canonical server persistence:
```text
DRAFT
  ↓ (User clicks "Save Study Session")
PENDING_SUBMISSION (stamped with clientSubmissionId)
  ↓ (Network available & Supabase insertion succeeds)
CANONICAL SUPABASE INSERT (IndexedDB local record deleted)
```
If the network is unavailable or the server fails, the local record transitions to or remains as `pending_submission`, safely preserving all student data on the local device.

### Localhost Development & Production Preview
Use the Antigravity-managed Node/pnpm environment:
```bash
# Set PATH for local toolchains
export PATH="/Users/ayushpatil5408/.gemini/antigravity-ide/bin:/Users/ayushpatil5408/.local/share/pnpm/bin:$PATH"

# Run development server (Vite HMR on port 5173):
pnpm run dev

# Build and preview production bundle (Vite preview on port 4173):
pnpm run build
pnpm run preview
```

### Manual Testing: Offline Submission & Network Failure Simulation
1. **Navigate to Log Session Page**:
   - Open `http://localhost:5173/log-session` in a modern Chromium or Safari browser.
   - Enter session details (Subject, Duration, Question Counts, Notes).
2. **Simulate Offline Mode**:
   - Open Browser DevTools (`F12` or `Cmd+Option+I`) -> **Network** tab.
   - Change throttling from "No throttling" to **Offline**.
3. **Trigger Explicit Submission**:
   - Click **Save Study Session**.
   - Notice the form transitions to pending state:
     - Warning banner appears: `Submission Pending — Network unavailable. Your session is safely stored locally.`
     - Status indicator displays: `Ready to submit (Stored locally)`.
     - An explicit action button `Retry / Submit Now` is displayed.
4. **Inspect IndexedDB**:
   - Navigate to DevTools -> **Application** (or **Storage** in Firefox/Safari) -> **IndexedDB** -> `qtracker_offline_db` -> `study_session_drafts`.
   - Select the stored object:
     - `status`: `'pending_submission'`
     - `clientSubmissionId`: `sub_<userId>_<timestamp>_<random>` (stable idempotency identifier).
     - Data payload is complete and uncorrupted.
5. **Verify Reconnection & Explicit Retry**:
   - Switch DevTools Network back to **No throttling** (Online).
   - Either wait for the safe auto-sync trigger on reconnect, or click **Retry / Submit Now**.
   - The indicator briefly displays `Submitting...`, then transitions to success.
   - Re-check IndexedDB: the pending record is completely removed from `study_session_drafts`.
   - Check Dashboard or History: the newly persisted session appears immediately in canonical analytics.

### Verifying Duplicate Prevention (Server-Side Idempotency)
1. **Idempotency Key Verification**:
   - Check migration `supabase/migrations/20261007000003_add_study_session_client_submission_id.sql`.
   - In PostgreSQL, verify the unique partial index:
     ```sql
     CREATE UNIQUE INDEX idx_study_sessions_user_client_submission_id
     ON study_sessions (user_id, client_submission_id)
     WHERE client_submission_id IS NOT NULL;
     ```
2. **Simulate Lost Server Response (Duplicate Insert Retry)**:
   - When a network connection drops *after* Supabase successfully inserts the row, the client retry issues an `INSERT` with the exact same `client_submission_id`.
   - PostgreSQL throws error `23505` (`unique_violation`) matching index `idx_study_sessions_user_client_submission_id`.
   - `createStudySession()` catches this specific error via `isClientSubmissionIdUniqueViolation()` and reconciles by fetching the existing canonical row.
   - Result: exactly 1 canonical row exists in `study_sessions`, and the client cleanly removes its local pending record.

### Automated Test Suites
Run the dedicated Phase 7.2 and full regression test suites:
```bash
# Run server-side idempotency & 23505 reconciliation tests
pnpm vitest run src/test/submission-idempotency.test.ts

# Run offline submission lifecycle, banner, and user-isolation tests
pnpm vitest run src/test/offline-submission-lifecycle.test.tsx

# Run full project regression (all 260 tests)
pnpm test
```

### Known Environment Limitations
- **Background Sync API**: Intentionally NOT used in Phase 7.2. Synchronization is application-controlled to avoid silent, untracked academic record generation.
- **Service Worker POST Interception**: The service worker caches static assets only. It never intercepts Supabase GraphQL/REST mutation endpoints.
- **Device-Local IndexedDB**: IndexedDB is local to the device browser profile. Pending submissions remain isolated to the client device and are never shared across profiles or devices until server persistence.
