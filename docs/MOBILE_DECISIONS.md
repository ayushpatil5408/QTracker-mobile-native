# QTracker Mobile Native — Architecture & Migration Decisions

> **Status**: Phase 0 Complete (Audit & Migration Plan)
> **Target**: 100% Local-First Native iOS & Android App via Capacitor + SQLite (`qtracker.db`)

---

## 1. Phase 0 Audit

### 1.1 Supabase References
| Category | Files |
|---|---|
| **Client & Config** | `src/lib/supabase.ts`, `vite.config.ts` (Workbox denylist), `.env`, `.env.example`, `.env.local`, `package.json` (`@supabase/supabase-js`) |
| **Database Types & Schema** | `src/types/database.ts`, `supabase/full_schema.sql`, `supabase/migrations/*` |
| **Auth & Context** | `src/context/AuthProvider.tsx`, `src/context/authContextDef.ts`, `src/services/auth.ts`, `src/services/authContext.ts` |
| **Services** | `src/services/studySessions.ts`, `src/services/subjects.ts`, `src/services/exams.ts`, `src/services/profile.ts`, `src/services/notifications.ts`, `src/services/errors.ts` |
| **UI Pages** | `src/pages/LogSessionPage.tsx` (lines 496–512 Supabase SQL Editor hint), `src/features/auth/*` (Login, Signup, ForgotPassword, Verify, UpdatePassword), `src/components/auth/*` |
| **Tests** | `src/test/services.test.ts`, `src/test/history.test.ts`, `src/test/alerts.test.ts`, `src/test/auth.test.tsx`, `src/test/offline-submission-lifecycle.test.tsx`, `src/test/pwa.test.ts` |

### 1.2 Auth & User Session References
- `src/app/router.tsx`: `ProtectedRoute`, `PublicOnlyRoute`, `/login`, `/signup`, `/forgot-password`, `/verify`, `/update-password`.
- `src/pages/LoginPage.tsx`, `SignupPage.tsx`, `ForgotPasswordPage.tsx`, `VerifyPage.tsx`, `UpdatePasswordPage.tsx` (wrappers for `src/features/auth/*`).
- `src/components/layout/Sidebar.tsx`, `src/components/layout/TopNav.tsx`, `src/pages/ProfilePage.tsx`, `src/pages/LogSessionPage.tsx`: call `useAuth()` (`user`, `profile`, `signOut`, `refreshProfile`).

### 1.3 IndexedDB & Offline Drafts
- `src/lib/draftStorage.ts`: IndexedDB (`qtracker_offline_db`, store `study_session_drafts`) with `pending_submission` and `clientSubmissionId` network-retry logic.
- `src/hooks/useDraftManager.ts`: auto-save/recovery hook.
- Tests: `src/test/draft-storage.test.ts`, `src/test/draft-lifecycle.test.tsx`, `src/test/analytics-draft-boundary.test.ts`, `src/test/submission-idempotency.test.ts`, `src/test/offline-submission-lifecycle.test.tsx` (using `fake-indexeddb`).

### 1.4 Network, External URLs & PWA
- `index.html`: Google Fonts CDN (`https://fonts.googleapis.com`, `https://fonts.gstatic.com`). Must be replaced with locally bundled fonts.
- `src/services/auth.ts`: `fetch(data.url, { redirect: 'manual' })` for Google OAuth probe. Removed with auth.
- `vite.config.ts`: `vite-plugin-pwa` service worker & Google Fonts runtime caching. Must be disabled for native Capacitor builds (`CAPACITOR_BUILD=true` or mode flag) while keeping web/PWA build functional if needed.
- `src/components/pwa/PWAInstallAction.tsx`, `src/components/pwa/PWAStatusCard.tsx`, `src/hooks/usePWAInstall.ts`, `src/lib/pwa.ts`, `src/hooks/useOnlineStatus.ts`: PWA install prompts are hidden/disabled in native Capacitor shell.

### 1.5 Baseline Test & Build Status
- `npm run typecheck`: 0 errors.
- `npm run lint`: 0 warnings/errors.
- `npm run build`: succeeds (`dist/`).
- `npm test`: 254/264 pass; 10 failures in `src/test/pwa-install.test.tsx` due to Node v26's experimental `localStorage` getter overriding jsdom when `--localstorage-file` is absent. Will be fixed in `src/test/setup.ts`.
- Local native tooling: `xcodebuild` and `java` and `adb` are installed; `pod` (CocoaPods) and `gradle` / Android SDK path will be checked/documented in Phase 8.

---

## 2. Key Architectural Decisions

1. **Legacy `supabase/` Folder**: Moved to `legacy-web-reference/supabase/` (not imported by any runtime or build code) so zero active references remain in `src/` or root config, while preserving historical reference.
2. **Database & Schema Reconciliation**:
   - `supabase/full_schema.sql` had older column names (`message`, `is_read`, `accuracy_drop`) whereas `src/types/database.ts` and `src/services/notifications.ts` used `body`, `read_at`, `accuracy_decline`, `study_time_decline`, `volume_decline`, `consistency_decline`, `system`, `push_enabled`.
   - The SQLite schema aligns with the active domain model (`src/types/index.ts`) and prompt specification:
     - `profile` (single row, `id INTEGER PRIMARY KEY CHECK (id = 1)`, `display_name`, `timezone DEFAULT 'Asia/Kolkata'`, `created_at`, `updated_at`)
     - `subjects` (`id TEXT PRIMARY KEY`, `name`, `status`, `color`, `icon`, `created_at`, `updated_at`)
     - `exams` (`id TEXT PRIMARY KEY`, `name`, `status`, `target_date`, `created_at`, `updated_at`)
     - `study_sessions` (`id TEXT PRIMARY KEY`, `subject_id`, `exam_id`, `study_date`, `duration_minutes > 0`, `target_questions >= 0`, `correct_questions >= 0`, `wrong_questions >= 0`, `skipped_questions >= 0`, `CHECK` for `correct + wrong + skipped <= target` when target is set, `notes`, `created_at`, `updated_at`)
     - `notifications` (`id TEXT PRIMARY KEY`, `type`, `severity`, `alert_fingerprint TEXT UNIQUE`, `title`, `body`, `related_date`, `read_at`, `created_at`)
     - `notification_preferences` (single row, `id INTEGER PRIMARY KEY CHECK (id = 1)`, `accuracy_alerts`, `time_alerts`, `volume_alerts`, `consistency_alerts`, `notifications_enabled`, `daily_target_questions`, `daily_target_minutes`, `daily_reminder_enabled`, `daily_reminder_time`, `weekly_backup_reminder_enabled`, `created_at`, `updated_at`)
     - `session_drafts` (single or keyed local draft table in SQLite so drafts are also persisted in SQLite cleanly, or `@capacitor/preferences`; storing in SQLite `session_drafts` keeps everything transactional and testable in-memory!).
3. **Repository Pattern**:
   - Interfaces in `src/data/repositories/types.ts`: `ProfileRepository`, `SubjectRepository`, `ExamRepository`, `StudySessionRepository`, `NotificationRepository`, `PreferencesRepository`, `DraftRepository`.
   - SQLite implementations in `src/data/repositories/sqlite/*` backed by a thin `DatabaseAdapter` interface (`query`, `execute`, `runInTransaction`).
   - Native/Web uses `@capacitor-community/sqlite` (`jeep-sqlite` + `sql.js` on web); Vitest uses `sql.js` in-memory via the exact same `DatabaseAdapter` interface.
4. **Auth Replacement & App Lock**:
   - `LocalProfileProvider` replaces `AuthProvider` while exposing `useAuth()` with a compatible shape (`profile`, `isLoading`, `isAuthenticated`, `refreshProfile`, `completeOnboarding`) so existing pages require minimal edits.
   - First launch without a `profile` row renders an Onboarding screen (Display Name + Timezone) matching the Claymorphism + Glassmorphism design.
   - Optional App Lock: 4–6 digit PIN stored in secure storage (`capacitor-secure-storage-plugin` or `@aparajita/capacitor-secure-storage`, fallback to WebCrypto-hashed storage on web dev) + optional Biometric unlock (Face ID / Fingerprint) with configurable background lock timeout in Settings.
5. **Capacitor Plugins**:
   - `@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`, `@capacitor/android` (Capacitor 6)
   - `@capacitor-community/sqlite` + `jeep-sqlite` + `sql.js`
   - `@capacitor/app`, `@capacitor/haptics`, `@capacitor/keyboard`, `@capacitor/status-bar`, `@capacitor/splash-screen`
   - `@capacitor/local-notifications`, `@capacitor/filesystem`, `@capacitor/share`, `@capacitor/preferences`
   - Biometric & Secure Storage plugins (verified for Capacitor 6 compatibility in Phase 1).
   - `@capacitor/assets` for generating iOS/Android icons and splash screens.

---

## 3. Phased Execution Plan

- **Phase 1**: Install Capacitor 6 + core plugins, `npx cap init`, add `ios/` and `android/`, configure `capacitor.config.ts` and `CAPACITOR_BUILD` flag in `vite.config.ts`.
- **Phase 2**: Implement `DatabaseAdapter`, `schema_version` + ordered migrations (`src/db/migrations/`), web `jeep-sqlite` fallback, and all SQLite repositories (`src/data/repositories/`).
- **Phase 3**: Rewire `src/services/*` to repositories, remove `@supabase/supabase-js` & Supabase env/files, replace `AuthProvider` with `LocalProfileProvider`, add Onboarding flow & App Lock (PIN + Biometric).
- **Phase 4**: Simplify offline drafts (remove `pending_submission`/`clientSubmissionId` retry logic, keep auto-save & recovery), wire `alerts.ts` after session save/edit/delete & app foreground, integrate `@capacitor/local-notifications` + daily study reminder.
- **Phase 5**: Build Settings > Data section (JSON full backup export via Filesystem + Share, CSV export, JSON import with preview & Merge/Replace transactional restore, weekly backup reminder, double-confirmed Delete All).
- **Phase 6**: Mobile UX polish (safe areas, Android hardware back button, keyboard scroll-into-view & `inputmode`, StatusBar/SplashScreen `#011425`, Haptics, local bundled fonts, `@capacitor/assets` icons & splash).
- **Phase 7**: Update & expand Vitest suite (in-memory `sql.js` tests for migrations, CRUD, alert dedup, backup/restore round-trip, CSV, archiving), add 1,000-session dev seeder, verify 360px chart responsiveness & `tsc`/`lint`.
- **Phase 8**: `npx cap sync`, Android debug APK build & iOS Xcode project verification + physical device/simulator runbook.
- **Phase 9**: Update `README.md` with mobile setup, build/run instructions, local storage/backup guide, and troubleshooting.


---

## 4. Implementation Notes & Pinned Plugins

### 4.1 Installed Capacitor & Storage Dependencies
- `@capacitor/core@^6.2.0`, `@capacitor/cli@^6.2.0`, `@capacitor/ios@^6.2.0`, `@capacitor/android@^6.2.0`
- `@capacitor-community/sqlite@^6.0.2`, `jeep-sqlite@^2.8.0`, `sql.js@^1.17.0`
- `@capacitor/app@^6.0.3`, `@capacitor/haptics@^6.0.3`, `@capacitor/keyboard@^6.0.4`, `@capacitor/status-bar@^6.0.3`, `@capacitor/splash-screen@^6.0.4`
- `@capacitor/local-notifications@^6.1.3`, `@capacitor/filesystem@^6.0.4`, `@capacitor/share@^6.0.4`, `@capacitor/preferences@^6.0.4`
- `@aparajita/capacitor-biometric-auth@^8.0.2`, `@aparajita/capacitor-secure-storage@^6.0.1`
- `@fontsource/plus-jakarta-sans@^5.3.0`, `@fontsource/outfit@^5.3.0`, `@fontsource/jetbrains-mono@^5.3.0`
- `@capacitor/assets@^4.0.0`

### 4.2 Phase 8 Verification Notes
- **Android**: `npx cap sync android` + `./gradlew assembleDebug` succeeded using Gradle 8.9 (`gradle-wrapper.properties` updated from `8.2.1-all` due to `services.gradle.org` timeout in wrapper download, using locally cached `gradle-8.9-bin`). Produced `android/app/build/outputs/apk/debug/app-debug.apk`.
- **iOS**: `npx cap copy ios` synced `dist/` into `ios/App/App/public/` and `Info.plist` includes `NSFaceIDUsageDescription`. CocoaPods (`pod`) is not installed on this host, so `cd ios/App && pod install` must be run once on a macOS environment with CocoaPods before building in Xcode.
