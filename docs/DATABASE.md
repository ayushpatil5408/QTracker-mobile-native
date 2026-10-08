# QTracker Database Architecture & Schema Specification

## 1. Overview
QTracker uses **PostgreSQL** hosted via **Supabase**. The database enforces strict per-user multi-tenant isolation at the database engine level via **Row Level Security (RLS)** and composite relational constraints.

---

## 2. Relational Schema & Tables

### 2.1 `profiles`
Represents public student identity linked directly to `auth.users`.
* `id` (`UUID`, PK) → references `auth.users(id)` ON DELETE CASCADE
* `display_name` (`TEXT`)
* `timezone` (`TEXT`, default `'Asia/Kolkata'`)
* `created_at` (`TIMESTAMPTZ`, default `now()`)
* `updated_at` (`TIMESTAMPTZ`, default `now()`)

### 2.2 `subjects`
Fundamental academic tracking dimension.
* `id` (`UUID`, PK, default `gen_random_uuid()`)
* `user_id` (`UUID`, NOT NULL) → references `auth.users(id)` ON DELETE CASCADE
* `name` (`TEXT`, NOT NULL)
* `status` (`TEXT`, NOT NULL, default `'active'`, CHECK `status IN ('active', 'archived')`)
* `created_at` (`TIMESTAMPTZ`, default `now()`)
* `updated_at` (`TIMESTAMPTZ`, default `now()`)
* Unique constraint: `(id, user_id)`
* Partial unique index: `(user_id, lower(name))` WHERE `status = 'active'`

### 2.3 `exams` (Optional Dimension)
Optional competitive or entrance examination target.
* `id` (`UUID`, PK, default `gen_random_uuid()`)
* `user_id` (`UUID`, NOT NULL) → references `auth.users(id)` ON DELETE CASCADE
* `name` (`TEXT`, NOT NULL)
* `status` (`TEXT`, NOT NULL, default `'active'`, CHECK `status IN ('active', 'archived')`)
* `target_date` (`DATE`, nullable)
* `created_at` (`TIMESTAMPTZ`, default `now()`)
* `updated_at` (`TIMESTAMPTZ`, default `now()`)
* Unique constraint: `(id, user_id)`
* Partial unique index: `(user_id, lower(name))` WHERE `status = 'active'`

### 2.4 `study_sessions`
Core study effort and question outcome event ledger.
* `id` (`UUID`, PK, default `gen_random_uuid()`)
* `user_id` (`UUID`, NOT NULL) → references `auth.users(id)` ON DELETE CASCADE
* `subject_id` (`UUID`, NOT NULL)
* `exam_id` (`UUID`, nullable)
* `study_date` (`DATE`, NOT NULL)
* `duration_minutes` (`INTEGER`, NOT NULL, CHECK `duration_minutes > 0`)
* `target_questions` (`INTEGER`, nullable, CHECK `target_questions >= 0`)
* `correct_questions` (`INTEGER`, nullable, CHECK `correct_questions >= 0`)
* `wrong_questions` (`INTEGER`, nullable, CHECK `wrong_questions >= 0`)
* `skipped_questions` (`INTEGER`, nullable, CHECK `skipped_questions >= 0`)
* `notes` (`TEXT`, nullable)
* `created_at` (`TIMESTAMPTZ`, default `now()`)
* `updated_at` (`TIMESTAMPTZ`, default `now()`)

**Cross-Ownership Constraints:**
* `FOREIGN KEY (subject_id, user_id) REFERENCES subjects(id, user_id) ON DELETE RESTRICT`
* `FOREIGN KEY (exam_id, user_id) REFERENCES exams(id, user_id) ON DELETE RESTRICT`

> **Historical Integrity & Archival Principle:**
> Subjects and exams are soft-archived (`status: 'archived'`) rather than hard-deleted. Study sessions retain their subject and exam relationships permanently for longitudinal historical integrity. Hard deletion of an exam or subject that is referenced by any study session is strictly rejected by PostgreSQL (`ON DELETE RESTRICT`). (Updated in migration `20261007000001_fix_exam_session_delete_behavior.sql`).

### 2.5 `notifications`
Autonomous performance change alerts and system announcements.
* `id` (`UUID`, PK, default `gen_random_uuid()`)
* `user_id` (`UUID`, NOT NULL) → references `auth.users(id)` ON DELETE CASCADE
* `type` (`TEXT`, NOT NULL)
* `title` (`TEXT`, NOT NULL)
* `body` (`TEXT`, NOT NULL)
* `severity` (`TEXT`, NOT NULL, default `'info'`, CHECK `severity IN ('info', 'warning', 'alert')`)
* `related_date` (`DATE`, nullable)
* `read_at` (`TIMESTAMPTZ`, nullable)
* `created_at` (`TIMESTAMPTZ`, default `now()`)

### 2.6 `notification_preferences`
Threshold toggles and alert permissions per student.
* `user_id` (`UUID`, PK) → references `auth.users(id)` ON DELETE CASCADE
* `accuracy_alerts` (`BOOLEAN`, default `true`)
* `time_alerts` (`BOOLEAN`, default `true`)
* `volume_alerts` (`BOOLEAN`, default `true`)
* `consistency_alerts` (`BOOLEAN`, default `true`)
* `push_enabled` (`BOOLEAN`, default `false`)
* `email_enabled` (`BOOLEAN`, default `false`)
* `created_at` (`TIMESTAMPTZ`, default `now()`)
* `updated_at` (`TIMESTAMPTZ`, default `now()`)

---

## 3. Row Level Security (RLS) Strategy

All 6 public tables enable RLS. Policies verify `auth.uid() = user_id` (or `auth.uid() = id` on `profiles`).

### Cross-Ownership Defense-in-Depth
In addition to composite foreign keys `(subject_id, user_id)` and `(exam_id, user_id)`:
The RLS `WITH CHECK` expression on `study_sessions` explicitly asserts:
1. `auth.uid() = user_id`
2. `EXISTS (SELECT 1 FROM subjects WHERE subjects.id = subject_id AND subjects.user_id = auth.uid())`
3. `exam_id IS NULL OR EXISTS (SELECT 1 FROM exams WHERE exams.id = exam_id AND exams.user_id = auth.uid())`

---

## 4. Analytical Indexing

* `study_sessions(user_id)`
* `study_sessions(user_id, study_date DESC)`
* `study_sessions(user_id, subject_id)`
* `study_sessions(user_id, exam_id)`
* `subjects(user_id)`
* `exams(user_id)`
* `notifications(user_id, created_at DESC)`
* `notifications(user_id, read_at)`
* `notifications(user_id, alert_fingerprint) WHERE alert_fingerprint IS NOT NULL` (Unique index for idempotent alert deduplication)

---

## 5. Migration Conventions
All migrations are placed in `supabase/migrations/` using timestamp prefixes (`YYYYMMDDHHMMSS_name.sql`). Migrations must remain additive and idempotent.

---

## 6. Automatic Profile Provisioning & Triggers

To prevent race conditions and duplicate account creation from the client, new users in `auth.users` trigger the PostgreSQL function `public.handle_new_user()` via `AFTER INSERT ON auth.users`:
- Reads `NEW.raw_user_meta_data->>'display_name'` (defaulting to `'Aspirant'`).
- Sets default timezone to `'Asia/Kolkata'` (can be updated to client-detected IANA timezone via `updateProfile()`).
- Automatically inserts initial row in `public.profiles` (`ON CONFLICT (id) DO NOTHING`).
- Automatically inserts initial row in `public.notification_preferences` (`ON CONFLICT (user_id) DO NOTHING`).
- Eliminates client-side profile creation duplicates while preserving strict Row Level Security.

---

## 7. Performance Alerts & Notification Integration (Phase 5 & 5.1)

### 7.1 Notification Schema & Alert Fingerprint Column (Phase 5.1 Hardening)
The notifications table persists in-app alerts with the following schema:
- `id`: UUID Primary Key (`gen_random_uuid()`)
- `user_id`: UUID Foreign Key referencing `auth.users(id)`
- `type`: Stored as canonical rule keys (`accuracy_decline`, `study_time_decline`, `question_volume_decline`, `consistency_decline`)
- `title`: Short factual observation heading
- `body`: Plain-text description with optional embedded JSON metadata block
- `severity`: Always `'info'` (calm, non-alarmist)
- `related_date`: Date string (`YYYY-MM-DD`) indicating session/window date (metadata only)
- `alert_fingerprint`: TEXT column introduced in migration `20261007000002_add_notification_alert_fingerprint.sql`
- `read_at`: Timestamp indicating when notification was marked read
- `created_at`: Row creation timestamp

### 7.2 Database Uniqueness Guarantee & Concurrency Safety
- **Migration**: `20261007000002_add_notification_alert_fingerprint.sql`
- **Field Purpose**: Provides a database-enforced deduplication key for deterministic alert evaluation.
- **Uniqueness Scope**: Enforced via partial unique index:
  ```sql
  CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_user_fingerprint
    ON public.notifications(user_id, alert_fingerprint)
    WHERE alert_fingerprint IS NOT NULL;
  ```
- **User Isolation**: Strictly scoped to `(user_id, alert_fingerprint)`. User A and User B can generate identical fingerprints without conflict or interference.
- **Nullable Behavior**: Nullable (`TEXT NULL`), ensuring existing notifications and potential future non-alert notifications remain valid without backfill or schema errors.
- **Row Level Security**: Existing RLS isolation remains intact; the migration defensively ensures the notifications insert policy (`notifications_insert_own`) exists with `WITH CHECK (auth.uid() = user_id)`.
  - `notifications_select_own`: Users can only query rows where `user_id = auth.uid()`.
  - `notifications_insert_own`: Users can only insert rows where `user_id = auth.uid()`.
  - `notifications_update_own`: Users can only update their own notifications.
- **Idempotent Handling**: Applications catching duplicate constraint violation (PostgreSQL code `23505`) specifically on `idx_notifications_user_fingerprint` / `alert_fingerprint` safely ignore the duplicate insert and treat it as an expected idempotent completion (`{ data: null, error: null }`). All unrelated unique constraint violations (e.g. primary key conflicts) are propagated normally.

### 7.3 Structured Evidence Storage
Rich mathematical evidence is safely embedded inside `notifications.body` via a structured metadata comment marker:
```text
<Human-readable factual alert description>

<!-- qtracker:evidence:{"type":"accuracy_decline","fingerprint":"...","currentValue":74.0,"baselineValue":84.0,"deltaPp":-10.0,"unit":"percentage_points","currentAttempted":42,...} -->
```
- **Display Text**: Clean, plain-text factual observation for standard readers or legacy UI components.
- **Embedded Evidence Block**: Hydrated on read by `parseNotificationBody()` into typed domain objects (`AccuracyDeclineEvidence`, `StudyTimeDeclineEvidence`, `QuestionVolumeDeclineEvidence`, `ConsistencyDeclineEvidence`) to render statistical breakdown tables without recomputing rules.

### 7.4 Preference Enforcement
Before insertion, candidate alerts are checked against `notification_preferences`:
- `accuracy_alerts`: Enables/disables `accuracy_decline` alerts.
- `time_alerts`: Enables/disables `study_time_decline` alerts.
- `volume_alerts`: Enables/disables `question_volume_decline` alerts.
- `consistency_alerts`: Enables/disables `consistency_decline` alerts.

---

## 8. Historical Integrity & Session Mutation Constraints (Phase 6)

In Phase 6, existing historical study sessions can be edited in-place to correct recorded data without requiring any database schema migrations or secondary tables.

### 8.1 Mutation Security & Constraint Invariants
1. **Authenticated User Ownership**: Updates to `study_sessions` are scoped strictly to the authenticated user via RLS:
   ```sql
   CREATE POLICY "study_sessions_update_own"
     ON public.study_sessions
     FOR UPDATE
     USING (auth.uid() = user_id)
     WITH CHECK (
       auth.uid() = user_id
       AND EXISTS (SELECT 1 FROM subjects WHERE subjects.id = subject_id AND subjects.user_id = auth.uid())
       AND (exam_id IS NULL OR EXISTS (SELECT 1 FROM exams WHERE exams.id = exam_id AND exams.user_id = auth.uid()))
     );
   ```
2. **Immutable `user_id`**: The client never supplies or alters `user_id`. `updateStudySession` only accepts mutable domain fields (`studyDate`, `subjectId`, `examId`, `durationMinutes`, `targetQuestions`, `correctQuestions`, `wrongQuestions`, `skippedQuestions`, `notes`).
3. **Cross-User Subject & Exam Ownership**: Composite foreign keys `(subject_id, user_id) REFERENCES subjects(id, user_id)` and `(exam_id, user_id) REFERENCES exams(id, user_id)` guarantee that a user cannot assign another user's subject or exam to their session.
4. **Seamless "No Exam" Transitions**: `exam_id` remains strictly nullable. A student can change an exam-specific session to general academic work (`exam_id = null`) or vice versa without foreign-key conflict.
5. **Soft-Archived Reference Integrity**: Sessions referencing archived subjects or exams maintain relational integrity (`ON DELETE RESTRICT`). Soft-archiving does not break historical session rows.
6. **Domain Invariants**: In-application validation in `updateStudySession` ensures `durationMinutes > 0`, non-empty `studyDate`, and non-negative integers for all question fields before database submission.

### 8.2 Session Deletion Security & RLS Enforcements
Study sessions represent the leaf activity records in the data model. Deletion of erroneous entries is supported with the following guarantees:
1. **RLS Authorization**: Governed by the database policy `study_sessions_delete_own` (`USING (auth.uid() = user_id)`). A user cannot delete rows authored by other students.
2. **Service Scoping**: The service layer (`deleteStudySession`) binds the query to both `id` and the authenticated `user_id`:
   ```ts
   supabase.from('study_sessions').delete().eq('id', id).eq('user_id', userId);
   ```
3. **No Destructive Cascading**: `study_sessions` is a child table referencing `subjects` and `exams`. Deleting a session does not alter, cascade to, or delete any subject, exam, or profile entity.
4. **Immediate Analytics Alignment**: Derived dashboard metrics and historical summaries compute on-demand from the surviving canonical session records upon subsequent reload.


