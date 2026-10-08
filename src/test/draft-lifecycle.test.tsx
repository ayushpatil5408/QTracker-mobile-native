import 'fake-indexeddb/auto';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LogSessionPage } from '@/pages/LogSessionPage';
import { saveDraft, getDraft, listDrafts, DRAFT_DB_NAME } from '@/lib/draftStorage';
import * as studySessionsService from '@/services/studySessions';
import * as subjectsService from '@/services/subjects';
import * as examsService from '@/services/exams';
import * as authContextModule from '@/context/AuthContext';
import type { User as SupabaseUser, Session } from '@supabase/supabase-js';
import type { Subject, Exam, StudySession, User } from '@/types';

describe('Phase 7.1: Draft Lifecycle & UI Integration', () => {
  const TEST_USER_ID = 'usr_00000000-0000-0000-0000-000000000001';

  const mockSubjects: Subject[] = [
    {
      id: 'sub_pathology',
      userId: TEST_USER_ID,
      name: 'Pathology',
      status: 'active',
      createdAt: '2026-10-01T00:00:00Z',
    },
    {
      id: 'sub_physiology',
      userId: TEST_USER_ID,
      name: 'Physiology',
      status: 'active',
      createdAt: '2026-10-01T00:00:00Z',
    },
  ];

  const mockExams: Exam[] = [
    {
      id: 'exam_neet',
      userId: TEST_USER_ID,
      name: 'NEET PG 2027',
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

    // Mock AuthContext
    vi.spyOn(authContextModule, 'useAuth').mockReturnValue({
      user: { id: TEST_USER_ID, email: 'aspirant@qtracker.app' } as unknown as SupabaseUser,
      profile: { id: TEST_USER_ID, displayName: 'Test Aspirant' } as unknown as User,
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


    // Mock entity listings
    vi.spyOn(subjectsService, 'listSubjects').mockResolvedValue({
      data: mockSubjects,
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

  it('renders LogSessionPage with initial default state and draft status indicator', async () => {
    render(
      <MemoryRouter>
        <LogSessionPage />
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: /Log Study Session/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Study Date/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Duration/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Save Draft/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Save Study Session/i })).toBeInTheDocument();
  });

  it('detects existing unfinished draft on mount and displays DraftRecoveryBanner', async () => {
    // Pre-populate IndexedDB with an existing draft
    await saveDraft(
      {
        studyDate: '2026-10-05',
        subjectId: 'sub_pathology',
        examId: 'exam_neet',
        durationMinutes: 90,
        targetQuestions: 75,
        correctQuestions: 55,
        wrongQuestions: 15,
        skippedQuestions: 5,
        notes: 'Pre-existing draft notes about amyloidosis',
      },
      TEST_USER_ID
    );

    render(
      <MemoryRouter>
        <LogSessionPage />
      </MemoryRouter>
    );

    // Verify recovery banner appears
    const banner = await screen.findByRole('region', { name: /unfinished draft recovery/i });
    expect(banner).toBeInTheDocument();
    expect(screen.getByText(/Unfinished Draft Found/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Resume Draft/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Discard/i })).toBeInTheDocument();
  });

  it('resumes draft into form fields when Resume Draft is clicked', async () => {
    await saveDraft(
      {
        studyDate: '2026-10-05',
        subjectId: 'sub_pathology',
        examId: null,
        durationMinutes: 90,
        targetQuestions: 80,
        correctQuestions: 60,
        wrongQuestions: 15,
        skippedQuestions: 5,
        notes: 'Restored high-yield notes',
      },
      TEST_USER_ID
    );

    render(
      <MemoryRouter>
        <LogSessionPage />
      </MemoryRouter>
    );

    const resumeBtn = await screen.findByRole('button', { name: /Resume Draft/i });
    act(() => {
      fireEvent.click(resumeBtn);
    });

    // Verify banner is dismissed
    expect(screen.queryByRole('region', { name: /unfinished draft recovery/i })).toBeNull();

    // Verify inputs populated with draft data
    expect(screen.getByLabelText(/Study Date/i)).toHaveValue('2026-10-05');
    expect(screen.getByLabelText(/Duration/i)).toHaveValue(90);
    expect(screen.getByLabelText(/Question Target/i)).toHaveValue(80);
    expect(screen.getByLabelText(/Correct Answers/i)).toHaveValue(60);
    expect(screen.getByLabelText(/Wrong Answers/i)).toHaveValue(15);
    expect(screen.getByLabelText(/Skipped Questions/i)).toHaveValue(5);
    expect(screen.getByLabelText(/Session Notes/i)).toHaveValue('Restored high-yield notes');
  });

  it('deletes draft and clears banner when Discard is clicked', async () => {
    const saved = await saveDraft(
      {
        studyDate: '2026-10-05',
        subjectId: 'sub_physiology',
        examId: null,
        durationMinutes: 45,
        targetQuestions: null,
        correctQuestions: null,
        wrongQuestions: null,
        skippedQuestions: null,
        notes: 'To be discarded',
      },
      TEST_USER_ID
    );

    render(
      <MemoryRouter>
        <LogSessionPage />
      </MemoryRouter>
    );

    const discardBtn = await screen.findByRole('button', { name: /Discard/i });
    await act(async () => {
      fireEvent.click(discardBtn);
    });

    // Verify banner is dismissed
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: /unfinished draft recovery/i })).toBeNull();
    });

    // Verify draft was deleted from IndexedDB
    const retrieved = await getDraft(saved.id, TEST_USER_ID);
    expect(retrieved).toBeNull();
  });

  it('debounces autosave when meaningful form changes are made', async () => {
    render(
      <MemoryRouter>
        <LogSessionPage />
      </MemoryRouter>
    );

    await screen.findByRole('heading', { name: /Log Study Session/i });

    const notesInput = screen.getByLabelText(/Session Notes/i);

    // Type notes into the form
    act(() => {
      fireEvent.change(notesInput, { target: { value: 'Autosave test notes typing' } });
    });

    // Wait for debounce timer (700ms) to persist
    await waitFor(
      async () => {
        const drafts = await listDrafts(TEST_USER_ID);
        expect(drafts.length).toBeGreaterThan(0);
        expect(drafts[0]?.notes).toBe('Autosave test notes typing');
      },
      { timeout: 2000 }
    );
  });

  it('deletes local draft from IndexedDB when server submission succeeds', async () => {
    await saveDraft(
      {
        studyDate: '2026-10-07',
        subjectId: 'sub_pathology',
        examId: null,
        durationMinutes: 60,
        targetQuestions: 50,
        correctQuestions: 40,
        wrongQuestions: 10,
        skippedQuestions: 0,
        notes: 'Session to submit',
      },
      TEST_USER_ID
    );

    const mockCreatedSession: StudySession = {
      id: 'session_real_123',
      userId: TEST_USER_ID,
      subjectId: 'sub_pathology',
      examId: null,
      studyDate: '2026-10-07',
      durationMinutes: 60,
      targetQuestions: 50,
      correctQuestions: 40,
      wrongQuestions: 10,
      skippedQuestions: 0,
      notes: 'Session to submit',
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

    // Resume the draft
    const resumeBtn = await screen.findByRole('button', { name: /Resume Draft/i });
    act(() => {
      fireEvent.click(resumeBtn);
    });

    // Submit the session
    const submitBtn = screen.getByRole('button', { name: /Save Study Session/i });
    await act(async () => {
      fireEvent.click(submitBtn);
    });

    // Verify createStudySession was called
    expect(createSpy).toHaveBeenCalledTimes(1);

    // Verify success feedback appears
    expect(
      await screen.findByText(/Session Successfully Saved to Database/i)
    ).toBeInTheDocument();

    // Verify draft was removed from IndexedDB
    const remainingDrafts = await listDrafts(TEST_USER_ID);
    expect(remainingDrafts).toHaveLength(0);
  });

  it('preserves local draft in IndexedDB when server submission fails', async () => {
    const savedDraft = await saveDraft(
      {
        studyDate: '2026-10-07',
        subjectId: 'sub_pathology',
        examId: null,
        durationMinutes: 60,
        targetQuestions: 50,
        correctQuestions: 40,
        wrongQuestions: 10,
        skippedQuestions: 0,
        notes: 'Failing server session',
      },
      TEST_USER_ID
    );

    const createSpy = vi
      .spyOn(studySessionsService, 'createStudySession')
      .mockResolvedValue({ data: null, error: 'Database connection timeout' });

    render(
      <MemoryRouter>
        <LogSessionPage />
      </MemoryRouter>
    );

    // Resume the draft
    const resumeBtn = await screen.findByRole('button', { name: /Resume Draft/i });
    act(() => {
      fireEvent.click(resumeBtn);
    });

    // Submit the session
    const submitBtn = screen.getByRole('button', { name: /Save Study Session/i });
    await act(async () => {
      fireEvent.click(submitBtn);
    });

    expect(createSpy).toHaveBeenCalledTimes(1);

    // Verify error banner is displayed
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/Your draft is safely preserved on this device/i)).toBeInTheDocument();

    // Verify draft STILL exists in IndexedDB
    const draftAfterFailure = await getDraft(savedDraft.id, TEST_USER_ID);
    expect(draftAfterFailure).not.toBeNull();
    expect(draftAfterFailure?.notes).toBe('Failing server session');
  });

  it('allows manual Save Draft button triggering explicit local save', async () => {
    render(
      <MemoryRouter>
        <LogSessionPage />
      </MemoryRouter>
    );

    await screen.findByRole('heading', { name: /Log Study Session/i });

    // Set notes
    const notesInput = screen.getByLabelText(/Session Notes/i);
    act(() => {
      fireEvent.change(notesInput, { target: { value: 'Manual save notes' } });
    });

    // Click Save Draft
    const saveDraftBtn = screen.getByRole('button', { name: /Save Draft/i });
    await act(async () => {
      fireEvent.click(saveDraftBtn);
    });

    const drafts = await listDrafts(TEST_USER_ID);
    expect(drafts.length).toBeGreaterThan(0);
    expect(drafts[0]?.notes).toBe('Manual save notes');
  });
});
