# QTracker — Academic Performance Intelligence Cockpit (Local-First Mobile)

[![Capacitor](https://img.shields.io/badge/Capacitor-6.2-119EFF?style=flat&logo=capacitor&logoColor=white)](https://capacitorjs.com/)
[![SQLite](https://img.shields.io/badge/SQLite-Local--First-003B57?style=flat&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC?style=flat&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)

> **QTracker** is a 100% local-first, offline-capable native iOS and Android study performance intelligence app built with React, TypeScript, Capacitor 6, and on-device SQLite (`qtracker.db`). No cloud account, no backend server, and no internet connection required.

---

## Features

- **100% Local-First & Airplane-Mode Ready**: All data lives on-device in SQLite (`qtracker.db`) with versioned migrations (`schema_version`). Zero network calls.
- **Architectural Claymorphism + Glassmorphism UI**: Mineral teal & deep navy palette (`#011425`, `#1F4959`, `#5C7C89`) with locally bundled fonts (`Plus Jakarta Sans`, `Outfit`, `JetBrains Mono`).
- **Canonical Metric & Analytics Engine**: Tracks study duration, questions attempted, weighted accuracy, solving velocity, subject breakdown, and exam stream breakdown.
- **Local Onboarding & Optional App Lock**: First-launch local profile setup (display name + timezone) plus optional 4–6 digit PIN (stored in native keychain/keystore) and Face ID / Fingerprint unlock.
- **Auto-Saved Drafts**: Unfinished "Log Session" forms auto-save to SQLite (`session_drafts`) and recover cleanly without polluting Analytics or History.
- **Local Baseline Alerts & OS Notifications**: Evaluates accuracy, study time, question volume, and consistency deviations locally and dispatches deduplicated in-app and OS-level notifications, plus configurable daily study and weekly backup reminders.
- **Data Safety & Backups**: Export full JSON backups or CSV session logs via the native share sheet, restore with preview and transactional Merge/Replace modes, or wipe all local data with double confirmation.

---

## Mobile Setup & Prerequisites

- **Node.js** 18+ and **pnpm** 9+
- **Android**: JDK 17+, Android SDK (`ANDROID_HOME` configured), and `adb` (Android Studio or `android-commandlinetools`)
- **iOS (macOS only)**: Xcode 15+ and **CocoaPods** (`brew install cocoapods` or `sudo gem install cocoapods`)

```bash
pnpm install
```

---

## Running & Building

### 1. Browser Development (`jeep-sqlite` + `sql.js`)

```bash
pnpm run dev
```

Runs the Vite dev server using `jeep-sqlite` + `public/assets/sql-wasm.wasm` in IndexedDB for fast UI iteration.

### 2. Android (Debug APK & Physical Phone)

```bash
# Build web bundle (disables PWA service worker for Capacitor) and sync Android
pnpm run build:mobile
npx cap sync android

# Build debug APK
cd android
./gradlew assembleDebug
```

The APK is output to:
`android/app/build/outputs/apk/debug/app-debug.apk`

**Install on a physical Android phone via USB debugging:**
1. Enable **Developer Options** and **USB Debugging** on your Android phone.
2. Connect via USB and verify with `adb devices`.
3. Install the APK:
   ```bash
   adb install -r android/app/build/outputs/apk/debug/app-debug.apk
   ```

### 3. iOS (Xcode Simulator & Physical Device)

```bash
# Build web bundle and sync iOS
pnpm run build:mobile
npx cap sync ios

# Install CocoaPods dependencies (required once or after plugin changes)
cd ios/App
pod install

# Open workspace in Xcode
npx cap open ios
```

**Run on Simulator or Physical iPhone:**
1. Always open `ios/App/App.xcworkspace` (not `.xcodeproj`).
2. Select the **App** target -> **Signing & Capabilities** -> select your **Personal Team** (free Apple ID) and ensure a unique Bundle Identifier if needed.
3. Choose an iOS Simulator or your connected iPhone and press **Run (⌘R)**.

---

## Local Storage, Migrations & Backups

- **SQLite Database**: Stored on-device as `qtracker` (`qtracker.db`) via `@capacitor-community/sqlite` with `PRAGMA foreign_keys = ON`.
- **Schema Migrations**: Versioned migrations in `src/db/migrations/` are tracked in `schema_version` and executed inside transactions so app updates never lose user data.
- **Backups (`Settings → Data Safety & Backups`)**:
  - **Export Full Backup (JSON)**: Exports all tables (`profile`, `subjects`, `exams`, `study_sessions`, `notifications`, `notification_preferences`, `session_drafts`) with `schemaVersion` and timestamp via `@capacitor/filesystem` + `@capacitor/share`.
  - **Export Sessions (CSV)**: Exports study sessions joined with subject and exam names.
  - **Restore**: Validates JSON, previews record counts, and runs **Merge** or **Replace** inside an atomic SQLite transaction (rolls back on any error).

---

## Testing & Quality Checks

```bash
pnpm run typecheck   # tsc --noEmit
pnpm run lint        # eslint . --max-warnings 0
pnpm test            # Vitest suite (in-memory sql.js + React Testing Library)
pnpm run build:mobile
```

---

## Troubleshooting

- **iOS `pod install` missing / build fails**: Install CocoaPods (`brew install cocoapods`), then run `cd ios/App && pod install` before opening `App.xcworkspace`.
- **Android Gradle wrapper download timeout**: Ensure `android/gradle/wrapper/gradle-wrapper.properties` points to a locally cached or reachable Gradle distribution (currently configured for `gradle-8.9-bin.zip`).
- **Android 13+ notifications not showing**: Grant notification permission when prompted, or enable it in Android **Settings → Apps → QTracker → Notifications**.
- **Web dev mode SQLite fails to load**: Ensure `public/assets/sql-wasm.wasm` exists (copied from `node_modules/sql.js/dist/sql-wasm.wasm`).
