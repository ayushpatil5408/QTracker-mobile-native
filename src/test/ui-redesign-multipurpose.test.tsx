import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { LogSessionPage } from '@/pages/LogSessionPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { Stat } from '@/components/ui/Stat';
import { formatDuration, formatPercentage } from '@/lib/formatters';
import { SessionDetailDrawer } from '@/features/history/components/SessionDetailDrawer';
import { Dialog } from '@/components/ui/Dialog';
import { Capacitor } from '@capacitor/core';
import { triggerErrorHaptic, triggerSuccessHaptic, triggerWarningHaptic } from '@/lib/haptics';
import { SqlJsMemoryAdapter } from '@/db/sqlJsAdapter';
import { setDatabaseForTesting, resetDatabaseForTesting } from '@/db';
import { clearRepositoryCache } from '@/data/repositories';
import { saveDraft, listDrafts } from '@/lib/draftStorage';
import * as studySessionsService from '@/services/studySessions';
import * as subjectsService from '@/services/subjects';
import * as examsService from '@/services/exams';
import * as authContextModule from '@/context/AuthContext';
import type { LocalAuthUser } from '@/context/authContextDef';
import type { Subject, Exam, StudySessionWithRelations, User } from '@/types';

describe('UI Redesign & Multi-Purpose Logging Integration', () => {
  const TEST_USER_ID = 'usr_00000000-0000-0000-0000-000000000001';

  const mockSubjects: Subject[] = [
    {
      id: 'sub_anatomy',
      userId: TEST_USER_ID,
      name: 'Anatomy',
      status: 'active',
      createdAt: '2026-10-01T00:00:00Z',
    },
  ];

  const mockExams: Exam[] = [
    {
      id: 'exam_neet',
      userId: TEST_USER_ID,
      name: 'NEET PG',
      status: 'active',
      createdAt: '2026-10-01T00:00:00Z',
    },
  ];

  beforeEach(async () => {
    vi.restoreAllMocks();
    clearRepositoryCache();
    const adapter = await SqlJsMemoryAdapter.create();
    await setDatabaseForTesting(adapter);

    vi.spyOn(authContextModule, 'useAuth').mockReturnValue({
      ...authContextModule.defaultAuthContextValue,
      user: { id: TEST_USER_ID, email: null } as LocalAuthUser,
      profile: { id: TEST_USER_ID, displayName: 'Test Aspirant' } as unknown as User,
      isLoading: false,
      isAuthenticated: true,
    });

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

  afterEach(async () => {
    vi.restoreAllMocks();
    await resetDatabaseForTesting();
    clearRepositoryCache();
  });

  it('saves LogSessionPage with 1 default MCQ block as before', async () => {
    const createSpy = vi
      .spyOn(studySessionsService, 'createStudySession')
      .mockResolvedValue({
        data: {
          id: 'sess-1',
          userId: TEST_USER_ID,
          subjectId: 'sub_anatomy',
          examId: null,
          studyDate: '2026-12-10',
          durationMinutes: 60,
          targetQuestions: null,
          correctQuestions: 18,
          wrongQuestions: 2,
          skippedQuestions: null,
          notes: null,
          createdAt: '2026-12-10T10:00:00Z',
          updatedAt: '2026-12-10T10:00:00Z',
        },
        error: null,
      });

    render(
      <MemoryRouter>
        <LogSessionPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/subject \*/i)).toHaveValue('sub_anatomy');
    });

    fireEvent.change(screen.getByLabelText(/Correct Answers/i), {
      target: { value: '18' },
    });
    fireEvent.change(screen.getByLabelText(/Wrong Answers/i), {
      target: { value: '2' },
    });

    fireEvent.click(screen.getByRole('button', { name: /save study session/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          subjectId: 'sub_anatomy',
          durationMinutes: 60,
          correctQuestions: 18,
          wrongQuestions: 2,
          activityBlocks: [
            expect.objectContaining({
              purpose: 'mcq',
              minutes: 60,
            }),
          ],
        })
      );
    });
  });

  it('updates live total when adding and removing activity blocks', async () => {
    render(
      <MemoryRouter>
        <LogSessionPage />
      </MemoryRouter>
    );

    await screen.findByRole('heading', { name: /Log Study Session/i });
    expect(screen.getByText('Total · 1h')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /\+ Add Activity Block/i }));
    expect(screen.getByText('Total · 1h 30m')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Remove activity block 2/i }));
    expect(screen.getByText('Total · 1h')).toBeInTheDocument();
  });

  it('requires a custom label (max 40 chars) when Custom purpose is selected', async () => {
    const createSpy = vi.spyOn(studySessionsService, 'createStudySession');

    render(
      <MemoryRouter>
        <LogSessionPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/subject \*/i)).toHaveValue('sub_anatomy');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Custom' }));

    const labelInput = screen.getByLabelText(/Custom label \*/i);
    expect(labelInput).toHaveAttribute('maxLength', '40');

    fireEvent.click(screen.getByRole('button', { name: /save study session/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /Custom activity blocks require a label/i
      );
    });
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('collapses question outcomes and shows N/A in preview when last MCQ block is removed', async () => {
    render(
      <MemoryRouter>
        <LogSessionPage />
      </MemoryRouter>
    );

    await screen.findByRole('heading', { name: /Log Study Session/i });
    expect(screen.getByLabelText(/Correct Answers/i)).toBeInTheDocument();

    // Switch the single MCQ block to Video Lectures
    fireEvent.click(screen.getByRole('button', { name: 'Video Lectures' }));

    expect(screen.queryByLabelText(/Correct Answers/i)).not.toBeInTheDocument();
    expect(
      screen.getByText(/Add an MCQ Practice block above to record question outcomes/i)
    ).toBeInTheDocument();
    expect(screen.getAllByText('N/A').length).toBeGreaterThanOrEqual(3);
  });

  it('displays N/A accuracy in History for a video-only session', async () => {
    const videoOnlySession: StudySessionWithRelations = {
      id: 'sess-video',
      userId: TEST_USER_ID,
      subjectId: 'sub_anatomy',
      examId: null,
      studyDate: '2026-12-09',
      durationMinutes: 45,
      activityType: 'video_lecture',
      activityLabel: null,
      activityBlocks: [{ id: 'blk-v1', purpose: 'video', minutes: 45 }],
      targetQuestions: null,
      correctQuestions: null,
      wrongQuestions: null,
      skippedQuestions: null,
      notes: 'Upper limb lecture',
      createdAt: '2026-12-09T10:00:00Z',
      updatedAt: '2026-12-09T10:00:00Z',
      subject: { id: 'sub_anatomy', name: 'Anatomy', status: 'active' },
      exam: null,
    };

    vi.spyOn(studySessionsService, 'listStudySessions').mockResolvedValue({
      data: [videoOnlySession],
      error: null,
    });

    render(
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>
    );

    const row = (await screen.findByRole('cell', { name: 'Anatomy' })).closest('tr');
    expect(row).not.toBeNull();
    expect(within(row!).getByText('N/A')).toBeInTheDocument();
    expect(within(row!).getByText('Video')).toBeInTheDocument();
  });

  it('preserves Dialog role, aria-modal, Escape, backdrop click, and Close label', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <Dialog isOpen={true} onClose={onClose} title="Audit Dialog">
        <p>Dialog Body</p>
      </Dialog>
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('data-state', 'open');
    expect(screen.getByRole('button', { name: /Close/i })).toBeInTheDocument();

    // Escape closes
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    // Backdrop click closes
    const backdrop = dialog.parentElement!;
    fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('saves and restores a draft containing an incomplete custom block', async () => {
    await saveDraft(
      {
        studyDate: '2026-12-10',
        subjectId: 'sub_anatomy',
        examId: null,
        durationMinutes: 0,
        activityBlocks: [{ id: 'draft-blk-1', purpose: 'custom', customLabel: '', minutes: 0 }],
        targetQuestions: null,
        correctQuestions: null,
        wrongQuestions: null,
        skippedQuestions: null,
        notes: 'Incomplete custom draft',
      },
      TEST_USER_ID
    );

    const stored = await listDrafts(TEST_USER_ID);
    expect(stored).toHaveLength(1);
    expect(stored[0]?.activityBlocks?.[0]?.purpose).toBe('custom');

    render(
      <MemoryRouter>
        <LogSessionPage />
      </MemoryRouter>
    );

    const resumeBtn = await screen.findByRole('button', { name: /Resume Draft/i });
    fireEvent.click(resumeBtn);

    expect(screen.getByLabelText(/Custom label \*/i)).toHaveValue('');
    expect(screen.getByLabelText(/Session Notes/i)).toHaveValue('Incomplete custom draft');
  });
});

describe('Step 6b: Focus Trap Robustness', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('Dialog sets initial focus, traps Tab/Shift+Tab, and restores focus to opener on close', async () => {
    const user = userEvent.setup();

    const Harness: React.FC = () => {
      const [open, setOpen] = React.useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open Modal
          </button>
          <Dialog isOpen={open} onClose={() => setOpen(false)} title="Focus Trap Modal">
            <button type="button">First Body Button</button>
            <button type="button">Last Body Button</button>
          </Dialog>
        </div>
      );
    };

    render(<Harness />);

    const opener = screen.getByRole('button', { name: 'Open Modal' });
    opener.focus();
    expect(opener).toHaveFocus();

    await user.click(opener);
    const closeBtn = screen.getByRole('button', { name: /Close modal/i });
    const firstBodyBtn = screen.getByRole('button', { name: 'First Body Button' });
    const lastBodyBtn = screen.getByRole('button', { name: 'Last Body Button' });

    // Initial focus enters the dialog
    expect(closeBtn).toHaveFocus();

    // Tab forward cycles through dialog controls and wraps back to first
    await user.tab();
    expect(firstBodyBtn).toHaveFocus();
    await user.tab();
    expect(lastBodyBtn).toHaveFocus();
    await user.tab();
    expect(closeBtn).toHaveFocus();

    // Shift+Tab from first wraps back to last
    await user.tab({ shift: true });
    expect(lastBodyBtn).toHaveFocus();

    // Closing restores focus to opener
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(opener).toHaveFocus();
    });
  });

  it('SessionDetailDrawer traps focus, disables pointer events while closing, and restores focus', async () => {
    const user = userEvent.setup();
    const session: StudySessionWithRelations = {
      id: 'sess-drawer',
      userId: 'u1',
      subjectId: 's1',
      examId: null,
      studyDate: '2026-12-10',
      durationMinutes: 45,
      activityType: 'video_lecture',
      activityLabel: null,
      activityBlocks: [{ id: 'b1', purpose: 'video', minutes: 45 }],
      targetQuestions: null,
      correctQuestions: null,
      wrongQuestions: null,
      skippedQuestions: null,
      notes: 'Focus test',
      createdAt: '2026-12-10T10:00:00Z',
      updatedAt: '2026-12-10T10:00:00Z',
      subject: { id: 's1', name: 'Physiology', status: 'active' },
      exam: null,
    };

    const DrawerHarness: React.FC = () => {
      const [open, setOpen] = React.useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open Drawer
          </button>
          <SessionDetailDrawer
            session={session}
            isOpen={open}
            onClose={() => setOpen(false)}
            onEdit={vi.fn()}
            onDelete={vi.fn()}
          />
        </div>
      );
    };

    render(<DrawerHarness />);
    const opener = screen.getByRole('button', { name: 'Open Drawer' });
    opener.focus();

    await user.click(opener);
    const closeHeaderBtn = screen.getByRole('button', { name: /Close session detail/i });
    const editBtn = screen.getByRole('button', { name: /Edit Session/i });

    expect(closeHeaderBtn).toHaveFocus();
    await user.tab({ shift: true });
    expect(editBtn).toHaveFocus();

    await user.keyboard('{Escape}');
    const drawer = screen.getByRole('dialog', { hidden: true });
    expect(drawer).toHaveAttribute('data-state', 'closed');
    expect(drawer.parentElement).toHaveClass('pointer-events-none');
    expect(drawer.parentElement).toHaveAttribute('aria-hidden', 'true');
    expect(opener).toHaveFocus();
  });

  it('haptic helpers are safe no-ops on web/PWA/jsdom without throwing', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);

    await expect(triggerErrorHaptic()).resolves.toBeUndefined();
    await expect(triggerSuccessHaptic()).resolves.toBeUndefined();
    await expect(triggerWarningHaptic()).resolves.toBeUndefined();
  });
});

describe('Step 6d: Worst-Case Layout & Edge Data', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('formats 999h 59m, 0.0%, 100.0%, and renders Stat with truncation title attributes', () => {
    expect(formatDuration(59999)).toBe('999h 59m');
    expect(formatPercentage(0)).toBe('0.0%');
    expect(formatPercentage(100)).toBe('100.0%');

    render(
      <Stat
        label="Study Time"
        value={formatDuration(59999)}
        subValue="1 session recorded"
      />
    );

    const kpiValue = screen.getByText('999h 59m');
    expect(kpiValue).toHaveAttribute('title', '999h 59m');
    expect(kpiValue).toHaveClass('truncate');
    expect(screen.getByText('1 session recorded')).toHaveAttribute(
      'title',
      '1 session recorded'
    );
  });

  it('renders Dashboard, Analytics, and History with 80-char subject, Devanagari, 10 blocks, 40-char custom label, and 0%/100% accuracy', async () => {
    const longSubjectName = 'A'.repeat(80);
    const devanagariSubjectName = 'शरीर रचना विज्ञान (Anatomy)';
    const customLabel40 = 'C'.repeat(40);
    const today = new Date().toISOString().split('T')[0]!;

    const tenBlocks = Array.from({ length: 10 }, (_, idx) => ({
      id: `blk-${idx}`,
      purpose: idx === 0 ? ('mcq' as const) : idx === 9 ? ('custom' as const) : ('video' as const),
      ...(idx === 9 ? { customLabel: customLabel40 } : {}),
      minutes: idx === 0 ? 59000 : 111,
    }));

    const sessions: StudySessionWithRelations[] = [
      {
        id: 'sess-extreme-1',
        userId: 'u1',
        subjectId: 'sub-long',
        examId: null,
        studyDate: today,
        durationMinutes: 59999,
        activityType: 'question_solving',
        activityLabel: null,
        activityBlocks: tenBlocks,
        targetQuestions: 10,
        correctQuestions: 10,
        wrongQuestions: 0,
        skippedQuestions: 0,
        notes: 'Extreme 100% accuracy session',
        createdAt: `${today}T10:00:00Z`,
        updatedAt: `${today}T10:00:00Z`,
        subject: { id: 'sub-long', name: longSubjectName, status: 'active' },
        exam: null,
      },
      {
        id: 'sess-extreme-2',
        userId: 'u1',
        subjectId: 'sub-dev',
        examId: null,
        studyDate: today,
        durationMinutes: 30,
        activityType: 'question_solving',
        activityLabel: null,
        activityBlocks: [{ id: 'blk-d1', purpose: 'mcq', minutes: 30 }],
        targetQuestions: 5,
        correctQuestions: 0,
        wrongQuestions: 5,
        skippedQuestions: 0,
        notes: 'Zero percent accuracy session',
        createdAt: `${today}T09:00:00Z`,
        updatedAt: `${today}T09:00:00Z`,
        subject: { id: 'sub-dev', name: devanagariSubjectName, status: 'active' },
        exam: null,
      },
    ];

    vi.spyOn(subjectsService, 'listSubjects').mockResolvedValue({
      data: [
        { id: 'sub-long', userId: 'u1', name: longSubjectName, status: 'active', createdAt: today },
        { id: 'sub-dev', userId: 'u1', name: devanagariSubjectName, status: 'active', createdAt: today },
      ],
      error: null,
    });
    vi.spyOn(examsService, 'listExams').mockResolvedValue({ data: [], error: null });
    vi.spyOn(studySessionsService, 'listStudySessions').mockResolvedValue({
      data: sessions,
      error: null,
    });

    const { unmount: unmountDash } = render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getAllByText(longSubjectName).length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getAllByText(devanagariSubjectName).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(customLabel40).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('100.0%').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('0.0%').length).toBeGreaterThanOrEqual(1);
    unmountDash();

    const { unmount: unmountHist } = render(
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>
    );
    const longCell = await screen.findByRole('cell', { name: longSubjectName });
    expect(longCell).toHaveAttribute('title', longSubjectName);
    expect(longCell).toHaveClass('truncate');
    expect(screen.getByRole('cell', { name: devanagariSubjectName })).toBeInTheDocument();
    unmountHist();

    // 1 session pluralization check on Analytics
    vi.spyOn(studySessionsService, 'listStudySessions').mockResolvedValue({
      data: [sessions[0]!],
      error: null,
    });
    render(
      <MemoryRouter>
        <AnalyticsPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('1 session')).toBeInTheDocument();
    });
  });
});
