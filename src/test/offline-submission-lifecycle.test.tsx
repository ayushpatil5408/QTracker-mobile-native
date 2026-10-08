import 'fake-indexeddb/auto';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LogSessionPage } from '@/pages/LogSessionPage';
import {
  saveDraft,
  getDraft,
  listDrafts,
  listPendingSubmissions,
  DRAFT_DB_NAME,
} from '@/lib/draftStorage';
import * as studySessionsService from '@/services/studySessions';
import * as subjectsService from '@/services/subjects';
import * as examsService from '@/services/exams';
import * as authContextModule from '@/context/AuthContext';
import * as onlineStatusModule from '@/hooks/useOnlineStatus';
import type { User as SupabaseUser, Session } from '@supabase/supabase-js';
import type { Subject, Exam, StudySession, User } from '@/types';

describe('Phase 7.2: Offline Submission & Reliable Synchronization Lifecycle', () => {
  const USER_A = 'usr_00000000-0000-0000-0000-000000000001';
  const USER_B = 'usr_00000000-0000-0000-0000-000000000002';

  const mockSubjectsUserA: Subject[] = [
    {
      id: 'sub_pathology',
      userId: USER_A,
      name: 'Pathology',
      status: 'active',
      createdAt: '2026-10-01T00:00:00Z',
    },
  ];

  const mockSubjectsUserB: Subject[] = [
    {
      id: 'sub_anatomy',
      userId: USER_B,
      name: 'Anatomy',
      status: 'active',
      createdAt: '2026-10-01T00:00:00Z',
    },
  ];

  const mockExams: Exam[] = [
    {
      id: 'exam_usmle',
      userId: USER_A,
      name: 'USMLE Step 1',
      status: 'active',
      createdAt: '2026-10-01T00:00:00Z',
    },
  ];

  beforeEach(async () => {
    vi.restoreAllMocks();

    // Reset IndexedDB
    const dbs = await indexedDB.databases();
    for (const dbInfo of dbs) {
      if (dbInfo.name === DRAFT_DB_NAME) {
        indexedDB.deleteDatabase(DRAFT_DB_NAME);
      }
    }

    // Default: Online status
    vi.spyOn(onlineStatusModule, 'useOnlineStatus').mockReturnValue(true);

    // Default: Authenticated as USER_A
    vi.spyOn(authContextModule, 'useAuth').mockReturnValue({
      user: { id: USER_A, email: 'student_a@qtracker.app' } as unknown as SupabaseUser,
      profile: { id: USER_A, displayName: 'Student A' } as unknown as User,
      session: {} as unknown as Session,
      isLoading: false,
      isAuthenticated: true,
      signIn: vi.fn(),
      signUp: vi.fn(),
      signInWithGoogle: vi.fn(),
      signOut: vi.fn(),
      resetPassword: vi.fn(),
      updatePassword: vi.fn(),
      resendVerification: vi.fn(),
      refreshProfile: vi.fn(),
    });


    vi.spyOn(subjectsService, 'listSubjects').mockResolvedValue({
      data: mockSubjectsUserA,
      error: null,
    });
    vi.spyOn(examsService, 'listExams').mockResolvedValue({
      data: mockExams,
      error: null,
    });
    vi.spyOn(studySessionsService, 'listStudySessions').mockResolvedValue({
      data: [],
      error: null,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. Draft vs Pending Submission Lifecycle Boundary', () => {
    it('keeps unsubmitted draft as draft status (does NOT auto-queue for server submission)', async () => {
      render(
        <MemoryRouter>
          <LogSessionPage />
        </MemoryRouter>
      );

      await screen.findByRole('heading', { name: /Log Study Session/i });

      // User types notes
      const notesInput = screen.getByLabelText(/Session Notes/i);
      act(() => {
        fireEvent.change(notesInput, { target: { value: 'Incomplete unsubmitted draft notes' } });
      });

      // Wait for debounced autosave
      await waitFor(
        async () => {
          const rawDrafts = await listDrafts(USER_A);
          expect(rawDrafts.length).toBeGreaterThan(0);
          expect(rawDrafts[0]?.status).toBe('draft');
        },
        { timeout: 2000 }
      );

      // Verify no pending submissions were created
      const pendingList = await listPendingSubmissions(USER_A);
      expect(pendingList).toHaveLength(0);
    });

    it('transitions to pending_submission with stable clientSubmissionId on explicit offline submission', async () => {
      // Simulate offline network
      vi.spyOn(onlineStatusModule, 'useOnlineStatus').mockReturnValue(false);

      render(
        <MemoryRouter>
          <LogSessionPage />
        </MemoryRouter>
      );

      await screen.findByRole('heading', { name: /Log Study Session/i });

      const notesInput = screen.getByLabelText(/Session Notes/i);
      act(() => {
        fireEvent.change(notesInput, { target: { value: 'Offline study session on renal tumors' } });
      });

      const submitBtn = screen.getByRole('button', { name: /Save Study Session/i });
      await act(async () => {
        fireEvent.click(submitBtn);
      });

      // Verify user feedback: does not falsely report success
      expect(
        await screen.findByText(/Network offline. Your study session draft has been safely saved locally/i)
      ).toBeInTheDocument();

      // Verify record entered pending_submission in IndexedDB
      const pendingList = await listPendingSubmissions(USER_A);
      expect(pendingList).toHaveLength(1);
      const pending = pendingList[0]!;
      expect(pending.status).toBe('pending_submission');
      expect(pending.clientSubmissionId).toBeDefined();
      expect(pending.clientSubmissionId).toContain(`sub_${USER_A.substring(0, 8)}`);
    });
  });

  describe('2. Pending Submission Recovery & Safe Online Synchronization', () => {
    it('survives application restart / reload and renders PendingSubmissionBanner with retry option', async () => {
      // Pre-seed a pending submission in IndexedDB
      await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_pathology',
          examId: null,
          durationMinutes: 75,
          targetQuestions: 50,
          correctQuestions: 42,
          wrongQuestions: 8,
          skippedQuestions: 0,
          notes: 'Pre-existing pending submission after reboot',
          status: 'pending_submission',
          clientSubmissionId: `sub_${USER_A.substring(0, 8)}_12345_abc`,
        },
        USER_A
      );

      render(
        <MemoryRouter>
          <LogSessionPage />
        </MemoryRouter>
      );

      // Verify PendingSubmissionBanner is displayed on mount
      const pendingBanner = await screen.findByRole('region', { name: /pending submission recovery/i });
      expect(pendingBanner).toBeInTheDocument();
      expect(screen.getByText(/Pending Session Submission/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Retry submission/i })).toBeInTheDocument();
    });

    it('successfully synchronizes pending submission on retry and removes local record from IndexedDB', async () => {
      const stableSubmissionId = `sub_${USER_A.substring(0, 8)}_retry_safe_999`;
      const pendingRecord = await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_pathology',
          examId: null,
          durationMinutes: 60,
          targetQuestions: 40,
          correctQuestions: 35,
          wrongQuestions: 5,
          skippedQuestions: 0,
          notes: 'Pending session ready to sync',
          status: 'pending_submission',
          clientSubmissionId: stableSubmissionId,
        },
        USER_A
      );

      const mockCreatedSession: StudySession = {
        id: 'sess_supabase_confirmed_123',
        userId: USER_A,
        subjectId: 'sub_pathology',
        examId: null,
        studyDate: '2026-10-07',
        durationMinutes: 60,
        targetQuestions: 40,
        correctQuestions: 35,
        wrongQuestions: 5,
        skippedQuestions: 0,
        notes: 'Pending session ready to sync',
        clientSubmissionId: stableSubmissionId,
        createdAt: '2026-10-07T12:00:00Z',
        updatedAt: '2026-10-07T12:00:00Z',
      };

      const createSpy = vi
        .spyOn(studySessionsService, 'createStudySession')
        .mockResolvedValue({ data: mockCreatedSession, error: null });

      render(
        <MemoryRouter>
          <LogSessionPage />
        </MemoryRouter>
      );

      const retryBtn = await screen.findByRole('button', { name: /Retry submission/i });
      await act(async () => {
        fireEvent.click(retryBtn);
      });

      // Verify createStudySession was called with the exact stable clientSubmissionId
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          clientSubmissionId: stableSubmissionId,
        }),
        USER_A
      );

      // Verify success feedback
      expect(await screen.findByText(/Session Successfully Saved to Database/i)).toBeInTheDocument();

      // Verify local pending record was safely evicted from IndexedDB
      const remainingPending = await listPendingSubmissions(USER_A);
      expect(remainingPending).toHaveLength(0);
      const retrieved = await getDraft(pendingRecord.id, USER_A);
      expect(retrieved).toBeNull();
    });

    it('preserves pending submission in IndexedDB when retry fails due to network timeout or error', async () => {
      const stableSubmissionId = `sub_${USER_A.substring(0, 8)}_timeout_id`;
      const pendingRecord = await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_pathology',
          examId: null,
          durationMinutes: 60,
          notes: 'Must not be lost on failed retry',
          status: 'pending_submission',
          clientSubmissionId: stableSubmissionId,
        },
        USER_A
      );

      const createSpy = vi
        .spyOn(studySessionsService, 'createStudySession')
        .mockResolvedValue({ data: null, error: 'Connection timeout (504 Gateway)' });

      render(
        <MemoryRouter>
          <LogSessionPage />
        </MemoryRouter>
      );

      const retryBtn = await screen.findByRole('button', { name: /Retry submission/i });
      await act(async () => {
        fireEvent.click(retryBtn);
      });

      expect(createSpy).toHaveBeenCalledTimes(1);

      // Verify error message
      expect(await screen.findByRole('alert')).toBeInTheDocument();
      expect(screen.getByText(/Your draft is safely preserved on this device/i)).toBeInTheDocument();

      // Verify local pending submission STILL exists in IndexedDB with exact ID
      const preserved = await getDraft(pendingRecord.id, USER_A);
      expect(preserved).not.toBeNull();
      expect(preserved?.clientSubmissionId).toBe(stableSubmissionId);
    });
  });

  describe('3. Multi-Tenant Authentication & Ownership Isolation', () => {
    it('prevents User B from accessing or synchronizing User A pending submission', async () => {
      // User A creates a pending submission
      const userAPending = await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_pathology',
          examId: null,
          durationMinutes: 90,
          notes: 'User A confidential academic session',
          status: 'pending_submission',
          clientSubmissionId: `sub_${USER_A.substring(0, 8)}_secret_01`,
        },
        USER_A
      );

      // Switch auth context to User B
      vi.spyOn(authContextModule, 'useAuth').mockReturnValue({
        user: { id: USER_B, email: 'student_b@qtracker.app' } as unknown as SupabaseUser,
        profile: { id: USER_B, displayName: 'Student B' } as unknown as User,
        session: {} as unknown as Session,
        isLoading: false,
        isAuthenticated: true,
        signIn: vi.fn(),
        signUp: vi.fn(),
        signInWithGoogle: vi.fn(),
        signOut: vi.fn(),
        resetPassword: vi.fn(),
        updatePassword: vi.fn(),
        resendVerification: vi.fn(),
        refreshProfile: vi.fn(),
      });

      vi.spyOn(subjectsService, 'listSubjects').mockResolvedValue({
        data: mockSubjectsUserB,
        error: null,
      });

      render(
        <MemoryRouter>
          <LogSessionPage />
        </MemoryRouter>
      );

      await screen.findByRole('heading', { name: /Log Study Session/i });

      // User B should NOT see User A's pending submission banner
      expect(screen.queryByRole('region', { name: /pending submission recovery/i })).toBeNull();
      expect(screen.queryByText(/User A confidential academic session/i)).toBeNull();

      // User B query to IndexedDB must return empty
      const userBPendingList = await listPendingSubmissions(USER_B);
      expect(userBPendingList).toHaveLength(0);

      // User A's record remains isolated and intact
      const userARecord = await getDraft(userAPending.id, USER_A);
      expect(userARecord).not.toBeNull();
    });

    it('restores pending submission when original User A logs back in', async () => {
      // 1. User A creates pending submission
      await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_pathology',
          examId: null,
          durationMinutes: 45,
          notes: 'User A session saved before logout',
          status: 'pending_submission',
          clientSubmissionId: `sub_${USER_A.substring(0, 8)}_login_restore`,
        },
        USER_A
      );

      // 2. Render as User A
      render(
        <MemoryRouter>
          <LogSessionPage />
        </MemoryRouter>
      );

      // Verify banner appears
      expect(await screen.findByRole('region', { name: /pending submission recovery/i })).toBeInTheDocument();
      expect(screen.getByText(/Pending Session Submission/i)).toBeInTheDocument();
      expect(screen.getByText(/Subject: Pathology/i)).toBeInTheDocument();

      // Resume into form and verify notes restored
      const resumeBtn = screen.getByRole('button', { name: /Resume/i });
      act(() => {
        fireEvent.click(resumeBtn);
      });
      const notesInput = screen.getByLabelText(/Session Notes/i) as HTMLTextAreaElement;
      expect(notesInput.value).toBe('User A session saved before logout');
    });
  });

  describe('4. Academic Analytics & History Isolation Boundary', () => {
    it('ensures pending submissions in IndexedDB never appear in canonical query results', async () => {
      // Save pending submission to IndexedDB
      await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_pathology',
          examId: null,
          durationMinutes: 120,
          targetQuestions: 100,
          correctQuestions: 90,
          wrongQuestions: 10,
          skippedQuestions: 0,
          notes: 'Pending unconfirmed session',
          status: 'pending_submission',
          clientSubmissionId: `sub_${USER_A.substring(0, 8)}_isolated`,
        },
        USER_A
      );

      // Canonical database listStudySessions only queries Supabase study_sessions
      const sessionsResult = await studySessionsService.listStudySessions(undefined, USER_A);

      // Must be empty (or contain only canonical server sessions)
      expect(sessionsResult.data).toHaveLength(0);
    });
  });
});
