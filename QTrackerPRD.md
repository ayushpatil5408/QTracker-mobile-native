QTRACKER

MASTER PRODUCT REQUIREMENTS DOCUMENT

Personal Academic Work & Performance Analytics Platform

Product thesis: QTracker does not tell a student how to study. It shows
the student how they are studying by converting daily work records into
structured, understandable performance intelligence.

## 1. Executive Summary

QTracker is a personal academic performance tracking platform designed
to let students record their real study activity and question-solving
outcomes, then transform those records into structured daily, weekly,
monthly and long-term analytics.

The product is intentionally not an LMS, question bank, coaching
platform or content marketplace. Its primary responsibility is
measurement and visibility. A student may log a session with a subject,
time spent, question target, correct answers, wrong answers and skipped
questions. An exam may optionally be attached to the session. If no exam
is relevant, the session remains valid as general study activity.

The system automatically calculates derived metrics such as accuracy,
attempt rate, completion, question velocity and time-based performance.
Analytics can be viewed globally, by subject, by exam, or by date range.
The product can notify the user when a meaningful performance decline is
detected, without turning those alerts into unsolicited study advice.

### 1.1 Product statement

"Track what you actually did. See exactly how you are progressing."

### 1.2 Core product loop

1.  User authenticates into a private account.

2.  User creates or selects subjects and, optionally, exam profiles.

3.  User records a study session manually or through a timer-assisted
    workflow.

4.  QTracker validates the data and calculates derived metrics.

5.  The session is stored permanently in the user's account.

6.  Analytics aggregate sessions across day, week, month and all-time
    periods.

7.  The dashboard visualises work volume, quality and consistency.

8.  The system detects statistically meaningful changes and may create
    an in-app performance notification.

## 2. Problem Definition & Opportunity

### 2.1 Problem

-   Students often know what they intended to study but lack a reliable
    record of what they actually completed.

-   Question counts alone do not communicate performance quality;
    correct, wrong and skipped outcomes need to be interpreted together.

-   Study time and question performance are commonly tracked in separate
    places or not tracked at all.

-   Students preparing for multiple examinations need to separate
    performance without being forced into an exam-centric workflow.

-   Long-term progress is difficult to understand when historical
    records are scattered across notebooks, spreadsheets, timers and
    memory.

-   Generic productivity tools can track time, while student planners
    can track schedules, but neither is specifically designed around
    question-level academic performance analytics.

Market observation: current student planners increasingly combine
schedules, tasks, exams, grades and focus tools, while time trackers
provide flexible manual/timer logging and reporting. QTracker's
opportunity is to own the intersection of study-time logging and
question-outcome analytics rather than duplicating a conventional
planner. citeturn1search2turn1search1

### 2.2 Opportunity

QTracker can become a student's longitudinal academic performance
record: a single source of truth for study effort and measurable
question-solving outcomes.

## 3. Product Vision, Mission & Principles

### 3.1 Non-goals

-   No built-in question bank in MVP.

-   No video/course marketplace in MVP.

-   No teacher/parent surveillance dashboard in MVP.

-   No AI tutor in MVP.

-   No automated study-plan recommendations in MVP.

-   No claims that an analytics score predicts exam rank or final
    result.

-   No gamification that pressures users through public leaderboards in
    MVP.

## 4. Target Users & Use Cases

### 4.1 Primary user stories

-   As a student, I can create an account and securely return to my data
    from another device.

-   As a student, I can log a study session without selecting an exam.

-   As a student, I can optionally associate a session with an exam.

-   As a student, I can record time spent manually.

-   As a student, I can record target, correct, wrong and skipped
    question counts.

-   As a student, I can see calculated accuracy and completion without
    manually calculating them.

-   As a student, I can review daily, weekly, monthly and all-time
    performance.

-   As a student, I can filter analytics by subject and exam.

-   As a student, I can edit or delete an incorrect historical entry.

-   As a student, I can receive an in-app notification when a meaningful
    decline is detected.

## 5. Information Architecture

Recommended top-level navigation:

-   Dashboard

-   Log Session

-   Analytics

-   History

-   Inbox

-   Profile / Settings

Optional later navigation: Calendar, Exam Center, Import/Export, Focus
Timer, Advanced Insights.

### 5.1 Dashboard information hierarchy

1.  Current-period summary: study time, questions, accuracy, completion.

2.  Performance trend visualization.

3.  Recent study activity.

4.  Subject/exam breakdown.

5.  Notable performance change.

6.  Shortcut to log another session.

## 6. Functional Requirements

### 6.1 Authentication & Account

Research note: OWASP recommends secure session management, unpredictable
session identifiers, rate limiting, and avoiding storage of
authentication tokens in browser localStorage/sessionStorage. Passwords
must never be stored plaintext and should use an appropriate password
hashing scheme such as Argon2id, bcrypt or PBKDF2.
citeturn0search1turn0search2turn0search4

Implementation note: a managed identity provider is preferred over
custom authentication logic. Current Supabase Auth supports password,
OTP and social login, including Google and Apple, and integrates with
database authorization through Row Level Security.
citeturn0search13turn0search11turn0search8

### 6.2 Onboarding

-   Collect display name.

-   Allow subject creation immediately.

-   Offer optional exam setup.

-   Allow user to skip exam configuration.

-   Offer an optional default daily question target and/or study-time
    target.

-   Do not force a target if the user does not want one.

-   Explain that targets can be changed later.

### 6.3 Subject Management

-   Create custom subject.

-   Rename subject.

-   Archive subject.

-   Restore archived subject.

-   Optional icon/color metadata.

-   Prevent accidental deletion when historical sessions exist; use
    archive semantics by default.

### 6.4 Exam Management

-   Create any exam type using free-form name.

-   Optional exam start/target date may be supported later.

-   Archive exam.

-   Associate multiple subjects with an exam through sessions rather
    than duplicating subjects.

-   Allow the same subject to be logged under different exams.

-   Support a 'No Exam' state.

### 6.5 Study Session Logging

Recommended rule: if question counts are entered, at least one of
correct/wrong/skipped should be greater than zero. If a session involved
study without questions, question fields may all be zero/blank while
duration remains valid.

### 6.6 Timer-assisted logging

-   Start timer with subject selected.

-   Optionally select exam.

-   Pause/resume.

-   Stop and convert elapsed duration into a session.

-   Allow manual correction before saving.

-   Never overwrite an already saved session silently.

Time tracking research supports providing both real-time timer capture
and manual retrospective entry because users may forget to start a
timer. citeturn1search1turn1search8

## 7. Analytics & Calculation Engine

### 7.1 Canonical metrics

Important distinction: 'attempted' is correct + wrong, while 'question
outcome total' includes skipped. This prevents skipped questions from
being accidentally counted as attempted.

### 7.2 Accuracy aggregation rule

Do not average daily accuracy percentages when producing a period-level
accuracy if the underlying attempt counts are available. Aggregate the
numerator and denominator first: period accuracy = total correct / total
attempted × 100. This prevents a 10-question session and a 200-question
session from receiving equal weight.

### 7.3 Weighted vs unweighted metrics

-   Period accuracy: weighted by attempted questions.

-   Period completion: total attempted / total target.

-   Average daily study time: total study minutes / active or calendar
    days, clearly labeled.

-   Average session duration: total minutes / session count.

-   Questions/hour: total attempted / total study hours.

-   Daily trend points: one point per date for visual continuity.

### 7.4 Time windows

### 7.5 Dimensions / filters

-   All activity

-   Subject

-   Exam

-   Subject + exam

-   Date range

All analytics screens should clearly display the active filter state so
users do not mistake a filtered result for an overall result.

## 8. Performance Monitoring & Alerts

QTracker should detect changes, not manufacture drama. An alert is
appropriate only when enough data exists and the change crosses a
defined threshold.

### 8.1 MVP alert principles

-   No alert from a single weak session unless the user explicitly
    enables immediate alerts.

-   Require a minimum data baseline before trend comparisons.

-   Prefer comparison against a rolling personal baseline rather than a
    generic population benchmark.

-   Use neutral language.

-   Do not provide unsolicited study advice in the MVP.

-   Avoid shame-based wording.

-   Allow notification preferences to be disabled.

### 8.2 Suggested initial detection rules

These thresholds are product defaults, not scientific diagnoses. They
should be configurable after observing real usage and false-positive
rates.

### 8.3 Notification example

"Performance Alert --- Your recent accuracy is 8.7 percentage points
below your previous baseline."

Avoid: "You are doing badly. Study harder."

## 9. UX / UI Specification

### 9.1 Experience principles

-   Fast logging: a routine session should be recordable in under a
    minute after familiarity.

-   Low cognitive load: only ask for data that materially improves
    analytics.

-   Progressive disclosure: advanced filters and breakdowns appear when
    useful.

-   Trustworthy numbers: show formulas/definitions where ambiguity
    exists.

-   Visual hierarchy: primary KPIs first, detailed charts second, raw
    history third.

-   Responsive by default: mobile is not a shrunk desktop interface.

-   Accessible charts: do not rely on color alone to communicate
    changes.

Dashboard visualization should prioritize rapid comprehension and
appropriate visual encodings; dashboard usability guidance emphasizes
visualization styles that support fast, reliable understanding.
citeturn1search13

### 9.2 Dashboard modules

### 9.3 Visualization rules

-   Line/area chart for time-series performance.

-   Bar chart for subject/exam comparisons.

-   Stacked bar for correct/wrong/skipped composition.

-   Calendar heatmap for active study days.

-   KPI cards for headline numbers.

-   Avoid 3D charts and decorative chart effects that reduce
    readability.

-   Always expose exact values through tooltips or accessible text.

-   Use icons, labels, patterns or text in addition to color.

## 10. History & Data Management

-   Chronological session list.

-   Filter by subject, exam and date.

-   Search optional notes.

-   Open session details.

-   Edit session.

-   Delete session with confirmation.

-   Show updated analytics after changes.

-   Support pagination/infinite scrolling for large histories.

-   Future: CSV/JSON export.

## 11. In-App Inbox

-   Unread/read state.

-   Timestamp.

-   Notification type.

-   Title + concise explanation.

-   Deep link to relevant analytics view.

-   Mark read / mark all read.

-   Notification preferences.

The inbox is the authoritative in-product record for QTracker-generated
alerts. Push/email delivery can be added later without making external
channels the source of truth.

## 12. Data Model

Recommended relational foundation: PostgreSQL or an equivalent
relational database.

### 12.1 Relational rules

-   Every user-owned entity contains user_id or is reachable through an
    ownership chain enforced by authorization.

-   exam_id on study_sessions is nullable.

-   subject_id on study_sessions is required.

-   Deleting a user must cascade or anonymize dependent data according
    to the final privacy policy.

-   Prefer soft-delete/archive for subjects and exams to preserve
    historical analytics.

-   Use UTC timestamps for server events and store the user's timezone
    preference for calendar-day analytics.

PostgreSQL Row-Level Security can enforce per-user row visibility and
modification rules; when RLS is enabled without an applicable policy,
normal access is denied. citeturn0search3

## 13. Technical Architecture

Recommended MVP architecture: a responsive TypeScript frontend, managed
authentication, PostgreSQL database, server-side API/data-access layer,
and a small analytics service/module. The architecture should remain
simple enough for a single developer or small team but preserve clean
boundaries.

Supabase is particularly aligned with this product because its current
authentication system supports password, OTP and social providers while
integrating with PostgreSQL Row Level Security. Firebase is also viable,
including phone-number authentication and Apple/Google sign-in, but the
final selection should be made before implementation begins.
citeturn0search13turn0search7turn0search9

## 14. API / Service Contract

### 14.1 Validation

-   Validate all numeric fields server-side.

-   Reject negative counts and invalid durations.

-   Ensure correct + wrong + skipped is internally consistent with the
    recorded outcome model.

-   Validate ownership before every update/delete.

-   Never trust user-supplied user_id.

-   Return structured validation errors suitable for frontend display.

## 15. Security, Privacy & Reliability

### 15.1 Security requirements

-   HTTPS/TLS everywhere in production.

-   Secure authentication provider configuration.

-   HttpOnly/Secure/SameSite cookie strategy where cookies are used.

-   No auth tokens in localStorage/sessionStorage for the web
    application.

-   Password hashing delegated to a mature auth system or implemented
    with Argon2id/bcrypt/PBKDF2.

-   OTP expiry, single-use enforcement and attempt limits.

-   Rate limiting for login, OTP, password reset and sensitive APIs.

-   Server-side authorization on every user-owned resource.

-   Database backups and tested restore procedure.

-   Audit logging for security-sensitive account events.

OWASP specifically recommends short-lived, single-use OTP handling with
strict attempt limits and warns against storing authentication/session
tokens in browser storage. citeturn0search4turn0search6

### 15.2 Privacy requirements

-   Collect only information needed for the product.

-   Make exam information optional.

-   Provide account deletion.

-   Provide a clear privacy policy before production launch.

-   Do not sell or expose student performance data.

-   Do not make student performance public by default.

-   Do not introduce parental/teacher sharing without explicit future
    consent flows.

### 15.3 Reliability targets

## 16. Accessibility & Responsive Design

-   Target WCAG 2.2 AA where practical for the web product.

-   Keyboard navigability.

-   Visible focus states.

-   Accessible form labels and errors.

-   Sufficient text/background contrast.

-   Charts paired with text summaries or data tables where needed.

-   Do not encode meaning using color alone.

-   Touch targets appropriate for mobile use.

-   Respect reduced-motion preferences.

-   Responsive layouts from small phone widths through desktop.

WCAG should be treated as the accessibility baseline for the production
web experience; the design system should encode accessible states rather
than leaving accessibility to final QA.

## 17. Performance Requirements

-   Dashboard should render the initial shell quickly on normal mobile
    networks.

-   Analytics queries should aggregate server-side for large histories.

-   Use indexed fields for user_id, study_date, subject_id and exam_id.

-   Paginate history results.

-   Avoid recalculating all historical analytics in the browser.

-   Cache stable aggregate results when beneficial.

-   Lazy-load advanced charts and secondary views.

## 18. Testing Strategy

### 18.1 Critical analytics test cases

-   0 attempts → accuracy should be shown as N/A, not 0% unless product
    explicitly chooses otherwise.

-   100 target, 72 correct, 18 wrong, 10 skipped → attempted 90,
    accuracy 80%, completion 90%.

-   Target 0 → target-based percentages should be N/A.

-   Only study time with no questions → time metrics valid; question
    metrics N/A.

-   Multiple sessions on same day → daily analytics aggregate them.

-   Same subject under two exams → exam-filtered analytics remain
    isolated.

-   No-exam sessions → included in overall and subject analytics,
    excluded from exam-specific views.

-   Editing a session changes all affected aggregates.

-   Deleting a session removes it from aggregates after confirmation.

## 19. Empty, Error & Edge States

-   New account with no sessions: explain the first action clearly.

-   No exam configured: show overall/subject analytics without forcing
    exam setup.

-   No data in selected date range: show an empty chart state, not a
    misleading zero trend.

-   No question data: show time-only analytics and explain why question
    metrics are unavailable.

-   Invalid session: preserve user input and display field-level errors.

-   Offline save attempt: preserve draft and allow retry.

-   Deleted subject: historical sessions retain the subject reference or
    a safe archived label.

-   Very large history: paginate and summarize.

## 20. Visual Design Direction

QTracker should feel like a calm, modern performance cockpit rather than
a school administration portal.

-   Data-forward visual hierarchy.

-   Strong but restrained typography.

-   Clear KPI emphasis.

-   Subtle depth and motion only where it improves understanding.

-   Consistent semantic states for positive, neutral and negative
    movement.

-   Charts should be the hero of analytics screens, not decorative
    cards.

-   Avoid excessive card grids that fragment one analytical story into
    unrelated boxes.

-   Use progressive disclosure for detailed breakdowns.

A recommended visual language is 'Academic Intelligence Dashboard':
clean base, strong data visualization, subtle gradients/accents, clear
state colors, and a high information-to-clutter ratio.

## 21. Product Roadmap

### 21.1 MVP definition of done

-   A new user can register/login securely.

-   A user can create subjects.

-   A user can optionally create exams.

-   A user can log a study session with time and question outcomes.

-   Saved data persists across sessions/devices.

-   Dashboard accurately reflects saved data.

-   History supports edit/delete.

-   Daily/weekly/monthly analytics are correct.

-   Subject and exam filtering works.

-   User-owned data cannot be accessed by another user.

-   Critical analytics calculations have automated tests.

## 22. Future Expansion Candidates

-   Mock-test entity with score, percentile and test metadata.

-   Topic-level tracking.

-   Question source / test series tracking.

-   Focus timer / Pomodoro.

-   Calendar heatmap.

-   Goal tracking.

-   CSV/Excel export.

-   PDF performance reports.

-   PWA/mobile push notifications.

-   AI-generated descriptive summaries of historical performance.

-   Optional teacher/mentor sharing with explicit consent.

-   Optional exam countdown and exam-day mode.

## 23. Business / Monetization Direction (Non-MVP)

The MVP should prove retention and logging behavior before monetization
is finalized.

-   Free core tracking and basic analytics.

-   Premium advanced analytics and exports.

-   Premium multi-exam analytics or longer historical comparisons.

-   Optional premium reports.

-   No intrusive advertising in core analytics views.

The business model should never make the basic integrity of a student's
historical record hostage to payment without a clear export/migration
path.

## 24. Research & Competitive Observations

Research was used to distinguish QTracker from adjacent categories
rather than to copy them.

## 25. Decisions Locked for Build

## 26. Product Acceptance Checklist

1.  Can a user create an account through a supported authentication
    method?

2.  Can the same account securely access its records later?

3.  Can a user log a subject-only session?

4.  Can a user log an exam-associated session?

5.  Can a user prepare for multiple exams?

6.  Can a subject exist across multiple exams?

7.  Can a user record time spent?

8.  Can a user record target/correct/wrong/skipped?

9.  Are derived metrics calculated consistently?

10. Are period metrics weighted correctly?

11. Can the user switch between day/week/month/all-time?

12. Can the user filter by subject and exam?

13. Can the user inspect historical records?

14. Can the user edit/delete records?

15. Do analytics update after edits/deletions?

16. Can the user receive and read performance alerts?

17. Can the user disable alert categories?

18. Can another user access these records? --- Must be NO.

19. Does the UI work on mobile and desktop?

20. Are key analytics understandable without relying only on color?

## 27. Build Handoff Specification

This PRD is intended to become the source-of-truth product specification
for implementation. The development agent should not begin by generating
large amounts of UI code. It should first establish the repository
structure, environment, design tokens, database schema, authentication
integration, data contracts and analytics calculation tests.

1.  Initialize the project and lock the chosen stack.

2.  Create the product/design-system foundation.

3.  Set up authentication and protected application routes.

4.  Create database schema and row-level authorization.

5.  Implement subject/exam management.

6.  Implement study-session CRUD.

7.  Implement and unit-test analytics functions.

8.  Build dashboard using real database data, not static mock metrics.

9.  Build history and filters.

10. Implement notification/inbox data model and initial rule engine.

11. Add automated tests and security checks.

12. Run responsive/accessibility QA.

13. Deploy staging environment.

14. Perform real-user validation before expanding scope.

## 28. Research Sources

OWASP Authentication Cheat Sheet ---
https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html

OWASP Password Storage Cheat Sheet ---
https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html

OWASP Session Management Cheat Sheet ---
https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html

OWASP Multifactor Authentication Cheat Sheet ---
https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html

PostgreSQL Row Security Policies ---
https://www.postgresql.org/docs/17/ddl-rowsecurity.html

Supabase Auth Documentation --- https://supabase.com/docs/guides/auth

Supabase Google Sign-In ---
https://supabase.com/docs/guides/auth/social-login/auth-google

Supabase Sign in with Apple ---
https://supabase.com/docs/guides/auth/social-login/auth-apple

Firebase Phone Authentication ---
https://firebase.google.com/docs/auth/web/phone-auth

Firebase Apple Authentication ---
https://firebase.google.com/docs/auth/web/apple

MyStudyLife Features --- https://mystudylife.com/tour/

Toggl Time Tracking Documentation ---
https://docs.toggl.com/time-tracking-in-toggl-2-0

Nielsen Norman Group -- Data Visualizations for Dashboards ---
https://www.nngroup.com/articles/data-visualization-dashboards/

| Document \| Value \|

| --- \| --- \|

| Product \| QTracker \|

| Document type \| Master PRD / Build Specification \|

| Status \| Baseline for product design and implementation \|

| Primary platforms \| Responsive Web + Mobile-ready architecture \|

| Core principle \| Record → Measure → Analyse → Visualise → Track →
  Notify \|

| Exam association \| Optional; never mandatory \|

| Primary user \| Student / entrance-exam aspirant / self-directed
  learner \|

| Item \| Definition \|

| --- \| --- \|

| Vision \| Become the clearest personal performance record for serious
  students. \|

| Mission \| Turn daily study activity into understandable, trustworthy
  performance intelligence. \|

| Positioning \| Academic performance tracker, not an LMS or coaching
  product. \|

| Core promise \| Every logged session becomes useful data. \|

| Design principle \| Clarity over clutter; insight over decoration. \|

| Privacy principle \| Student data belongs to the student and must be
  isolated by account. \|

| Advice boundary \| Observe and report; do not prescribe improvement
  strategies in the MVP. \|

| Flexibility principle \| Exam is optional; subject and study activity
  remain the core data model. \|

| Persona \| Need \| QTracker value \|

| --- \| --- \| --- \|

| Entrance-exam aspirant \| Track mock/practice work and accuracy. \|
  Exam-segregated analytics plus overall progress. \|

| Multi-exam aspirant \| Prepare for two or more exams simultaneously.
  \| Optional exam dimension and separate performance views. \|

| General student \| Track study without an exam. \| Subject + time +
  work logging with no exam required. \|

| Self-directed learner \| Understand consistency and effort. \|
  Longitudinal study-time and activity analytics. \|

| ID \| Requirement \| Priority \|

| --- \| --- \| --- \|

| AUTH-01 \| User can create an account using email/password. \| MVP \|

| AUTH-02 \| User can sign in with Google. \| MVP \|

| AUTH-03 \| User can sign in with Apple. \| MVP / platform dependent \|

| AUTH-04 \| User can sign in using phone number + OTP. \| MVP \|

| AUTH-05 \| Forgot/reset password flow exists where password auth is
  enabled. \| MVP \|

| AUTH-06 \| User can log out. \| MVP \|

| AUTH-07 \| Sessions persist securely across visits. \| MVP \|

| AUTH-08 \| User data is strictly isolated by account. \| MVP /
  critical \|

| AUTH-09 \| Account deletion is available. \| MVP \|

| AUTH-10 \| Authentication attempts and OTP attempts are rate limited.
  \| MVP / critical \|

| Field \| Required? \| Validation / behavior \|

| --- \| --- \| --- \|

| Date \| Yes \| Defaults to current date; editable. \|

| Subject \| Yes \| Existing subject or quick-create. \|

| Exam \| No \| Nullable. \|

| Duration \| Yes \| Minutes; positive value; configurable maximum. \|

| Question target \| No \| Non-negative integer. \|

| Correct \| No \| Non-negative integer. \|

| Wrong \| No \| Non-negative integer. \|

| Skipped \| No \| Non-negative integer. \|

| Notes \| No \| Optional short note; not used for analytics in MVP. \|

| Metric \| Formula / definition \|

| --- \| --- \|

| Attempted \| Correct + Wrong \|

| Question outcome total \| Correct + Wrong + Skipped \|

| Accuracy \| Correct / Attempted × 100; undefined if Attempted = 0 \|

| Attempt rate \| Attempted / Target × 100; only when Target \> 0 \|

| Target completion \| Attempted / Target × 100; cap display at 100%
  while retaining raw ratio if needed \|

| Correct rate \| Correct / Target × 100; useful when target is set \|

| Wrong rate \| Wrong / Attempted × 100 \|

| Skip rate \| Skipped / (Correct + Wrong + Skipped) × 100 \|

| Questions per hour \| Attempted / Study hours \|

| Correct questions per hour \| Correct / Study hours \|

| Study time \| Sum of duration in minutes \|

| Session count \| Count of valid sessions \|

| Active study days \| Distinct dates with at least one valid session \|

| View \| Default scope \| Comparison \|

| --- \| --- \| --- \|

| Today \| Current local calendar day \| Previous day optional \|

| Week \| Current week \| Previous week \|

| Month \| Current calendar month \| Previous month \|

| Custom \| User-selected date range \| Optional prior equivalent range
  \|

| All time \| All retained sessions \| No default comparison \|

| Alert \| Suggested trigger \| Example \|

| --- \| --- \| --- \|

| Accuracy decline \| Current 3-session weighted accuracy is ≥8
  percentage points below prior baseline, with ≥30 attempts in
  comparison window. \| 84% → 75% \|

| Study-time decline \| 7-day total is ≥25% below prior 7-day total,
  with prior baseline ≥3 active days. \| 12h → 8.5h \|

| Question-volume decline \| 7-day attempted questions ≥25% below prior
  7-day total. \| 520 → 380 \|

| Consistency decline \| Active study days fall by ≥2 versus previous
  comparable period. \| 6 days → 4 days \|

| Module \| Purpose \|

| --- \| --- \|

| Today summary \| Study time, questions, accuracy, completion. \|

| Performance trend \| Daily/weekly/monthly movement. \|

| Question outcome \| Correct/wrong/skipped composition. \|

| Subject breakdown \| Compare activity across subjects. \|

| Exam breakdown \| Compare optional exam streams. \|

| Recent sessions \| Fast access to latest records. \|

| Alert/inbox preview \| Surface important changes. \|

| Entity \| Core fields \|

| --- \| --- \|

| users \| id, display_name, created_at, updated_at \|

| auth identities \| provider, provider_subject, user_id \|

| subjects \| id, user_id, name, status, created_at \|

| exams \| id, user_id, name, status, target_date nullable \|

| study_sessions \| id, user_id, subject_id, exam_id nullable,
  study_date, duration_minutes, target_questions, correct_questions,
  wrong_questions, skipped_questions, notes, created_at, updated_at \|

| notifications \| id, user_id, type, title, body, severity,
  related_date, read_at, created_at \|

| notification_preferences \| user_id, accuracy_alerts, time_alerts,
  volume_alerts, consistency_alerts, push_enabled, email_enabled \|

| Layer \| Recommended direction \|

| --- \| --- \|

| Web frontend \| React + TypeScript + Vite or Next.js; responsive UI.
  \|

| Mobile \| Start with responsive/PWA; add React Native/Expo or native
  app when product validation justifies it. \|

| Auth \| Managed provider such as Supabase Auth or Firebase
  Authentication. \|

| Database \| PostgreSQL. \|

| API \| Type-safe REST or RPC layer; server validation mandatory. \|

| Charts \| Accessible React-compatible charting library. \|

| Notifications \| In-app first; push/email service later. \|

| Hosting \| Managed cloud deployment with HTTPS and automated backups.
  \|

| Observability \| Error tracking, structured logs, performance metrics.
  \|

| Endpoint / action \| Purpose \|

| --- \| --- \|

| POST /auth/signup \| Create account. \|

| POST /auth/login \| Authenticate. \|

| POST /auth/otp/request \| Request phone OTP. \|

| POST /auth/otp/verify \| Verify OTP. \|

| GET /me \| Current user profile. \|

| GET /subjects \| List subjects. \|

| POST /subjects \| Create subject. \|

| PATCH /subjects/:id \| Update/archive subject. \|

| GET /exams \| List exams. \|

| POST /exams \| Create exam. \|

| POST /study-sessions \| Create session. \|

| GET /study-sessions \| List/filter history. \|

| PATCH /study-sessions/:id \| Edit session. \|

| DELETE /study-sessions/:id \| Delete session. \|

| GET /analytics/summary \| Period summary. \|

| GET /analytics/trend \| Time-series data. \|

| GET /analytics/breakdown \| Subject/exam breakdown. \|

| GET /notifications \| Inbox. \|

| PATCH /notifications/:id/read \| Mark read. \|

| Area \| MVP target \|

| --- \| --- \|

| Data durability \| No intentional loss of saved sessions. \|

| API availability \| ≥99.5% monthly target after production
  stabilization. \|

| Analytics consistency \| Same inputs produce deterministic outputs. \|

| Backup \| Automated daily backups minimum; restore tested. \|

| Client recovery \| Failed save should preserve unsent form state where
  feasible. \|

| Layer \| Examples \|

| --- \| --- \|

| Unit \| Accuracy, completion, rates, weighted aggregation, trend
  calculations. \|

| Integration \| Create session → database → analytics update. \|

| Auth \| Signup, OAuth, OTP, logout, recovery. \|

| Authorization \| User A cannot read/update User B's sessions. \|

| UI \| Responsive forms, charts, filters, empty states. \|

| E2E \| New user → onboarding → log session → dashboard → history →
  edit. \|

| Security \| Rate limits, session handling, input validation, access
  control. \|

| Accessibility \| Keyboard, screen reader labels, contrast, focus. \|

| Phase \| Scope \| Outcome \|

| --- \| --- \| --- \|

| Phase 0 \| Architecture, design system, database schema, auth provider
  setup \| Build foundation \|

| Phase 1 \| Auth, onboarding, subjects, optional exams, session
  logging, persistence \| Functional MVP \|

| Phase 2 \| Dashboard, history, daily analytics, charts \| Useful
  personal tracker \|

| Phase 3 \| Weekly/monthly/all-time analytics, filters, comparisons \|
  Performance intelligence \|

| Phase 4 \| Alert engine + in-app inbox + notification preferences \|
  Monitoring layer \|

| Phase 5 \| PWA/mobile packaging, offline draft support, push
  notifications \| Cross-device product \|

| Phase 6 \| Advanced insights, imports/exports, richer exam tracking \|
  Scale-up \|

| Reference \| Relevant observation \| Implication for QTracker \|

| --- \| --- \| --- \|

| MyStudyLife \| Combines timetable, homework, exams, grades, reminders
  and focus tools across web/mobile. \| QTracker should stay focused on
  measurable work/performance rather than becoming a general planner. \|

| Toggl \| Supports timer capture, manual retrospective entry,
  calendar/log views and detailed reporting. \| QTracker should support
  both timer-assisted and manual time entry, while adding question
  outcomes. \|

| Study tracker apps \| Commonly combine session logs, target hours,
  streaks and analytics. \| QTracker's differentiation should be outcome
  quality + optional exam segmentation. \|

| OWASP \| Secure auth, session management, password handling and OTP
  controls are foundational. \| Use managed auth and defense-in-depth
  rather than custom security shortcuts. \|

| PostgreSQL \| Row-Level Security supports per-user row access
  policies. \| Use database-level isolation in addition to application
  authorization. \|

| Decision \| Locked direction \|

| --- \| --- \|

| Product name \| QTracker \|

| Exam required? \| No \|

| Subject required? \| Yes \|

| Study time required? \| Yes \|

| Question target required? \| No \|

| Correct/wrong/skipped required? \| No; required when question tracking
  is used \|

| Multiple exams \| Yes \|

| Exam-specific analytics \| Yes \|

| Overall analytics \| Yes \|

| Subject analytics \| Yes \|

| Daily/weekly/monthly \| Yes \|

| Long-term history \| Yes \|

| Performance alerts \| Yes, threshold-based \|

| Advice engine \| No for MVP \|

| Public profiles \| No for MVP \|

| Teacher/parent access \| No for MVP \|

| AI \| No core dependency for MVP \|

| Primary product philosophy \| Observe and explain performance; do not
  prescribe. \|
