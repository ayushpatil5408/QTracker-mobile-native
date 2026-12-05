import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { HistoryPage } from '@/pages/HistoryPage';
import {
  listStudySessions,
  listSubjects,
  listExams,
  updateStudySession,
  deleteStudySession,
} from '@/services';
import type { StudySessionWithRelations, Subject, Exam } from '@/types';

// Mock the services
vi.mock('@/services', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services')>();
  return {
    ...actual,
    listStudySessions: vi.fn(),
    listSubjects: vi.fn(),
    listExams: vi.fn(),
    updateStudySession: vi.fn(),
    deleteStudySession: vi.fn(),
  };
});

const mockSubjects: Subject[] = [
  { id: 'sub-phys', userId: 'u1', name: 'Physics', status: 'active', createdAt: '2026-10-01T00:00:00Z' },
  { id: 'sub-chem', userId: 'u1', name: 'Chemistry', status: 'active', createdAt: '2026-10-01T00:00:00Z' },
];

const mockExams: Exam[] = [
  { id: 'exam-jee', userId: 'u1', name: 'JEE Advanced', status: 'active', targetDate: null, createdAt: '2026-10-01T00:00:00Z' },
];

const mockSessions: StudySessionWithRelations[] = [
  {
    id: 's-1',
    userId: 'u1',
    subjectId: 'sub-phys',
    examId: 'exam-jee',
    studyDate: '2026-10-07',
    durationMinutes: 60,
    targetQuestions: 30,
    correctQuestions: 24,
    wrongQuestions: 6,
    skippedQuestions: 0,
    notes: 'Thermodynamics problems',
    createdAt: '2026-10-07T10:00:00Z',
    updatedAt: '2026-10-07T10:00:00Z',
    subject: { id: 'sub-phys', name: 'Physics', status: 'active' },
    exam: { id: 'exam-jee', name: 'JEE Advanced', status: 'active', targetDate: null },
  },
  {
    id: 's-2',
    userId: 'u1',
    subjectId: 'sub-chem',
    examId: null, // First-class No Exam
    studyDate: '2026-10-06',
    durationMinutes: 90,
    targetQuestions: null,
    correctQuestions: null,
    wrongQuestions: null,
    skippedQuestions: null,
    notes: 'Organic textbook reading',
    createdAt: '2026-10-06T10:00:00Z',
    updatedAt: '2026-10-06T10:00:00Z',
    subject: { id: 'sub-chem', name: 'Chemistry', status: 'active' },
    exam: null,
  },
];

describe('Phase 6: History UI & User Interaction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listSubjects).mockResolvedValue({ data: mockSubjects, error: null });
    vi.mocked(listExams).mockResolvedValue({ data: mockExams, error: null });
    vi.mocked(listStudySessions).mockResolvedValue({ data: mockSessions, error: null });
  });

  it('renders History workspace with ledger table and summary strip', async () => {
    render(
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /session history/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByRole('cell', { name: 'Physics' })).toBeInTheDocument();
      expect(screen.getByRole('cell', { name: 'Chemistry' })).toBeInTheDocument();
    });

    // Check KPI summary strip
    expect(screen.getByText(/weighted accuracy/i)).toBeInTheDocument();
    expect(screen.getByText(/pacing velocity/i)).toBeInTheDocument();
  });

  it('filters sessions by search term and restores on clearing search', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('cell', { name: 'Physics' })).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/search notes or topics/i);
    await user.type(searchInput, 'Thermodynamics');

    expect(screen.getByRole('cell', { name: 'Physics' })).toBeInTheDocument();
    expect(screen.queryByRole('cell', { name: 'Chemistry' })).not.toBeInTheDocument();

    // Clear search
    await user.clear(searchInput);
    expect(screen.getByRole('cell', { name: 'Chemistry' })).toBeInTheDocument();
  });

  it('displays empty state when filters yield zero matching records and provides reset action', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('cell', { name: 'Physics' })).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/search notes or topics/i);
    await user.type(searchInput, 'nonexistent topic xyz');

    expect(screen.getByText(/no sessions match the current filters/i)).toBeInTheDocument();

    // Click "Clear All Filters"
    const clearBtn = screen.getByRole('button', { name: /clear all filters/i });
    await user.click(clearBtn);

    expect(screen.getByRole('cell', { name: 'Physics' })).toBeInTheDocument();
  });

  it('opens session detail drawer and displays canonical metrics on inspect', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('cell', { name: 'Physics' })).toBeInTheDocument();
    });

    const inspectBtn = screen.getByRole('button', { name: /inspect session on 2026-10-07/i });
    await user.click(inspectBtn);

    // Drawer should open with heading
    expect(screen.getByText(/session audit detail/i)).toBeInTheDocument();
    expect(screen.getByText(/canonical performance metrics/i)).toBeInTheDocument();
    expect(screen.getByText('Thermodynamics problems')).toBeInTheDocument();

    // Close with Escape key
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /session audit detail/i })).not.toBeInTheDocument();
    });
  });

  it('opens edit modal and saves session correction', async () => {
    const user = userEvent.setup();
    const updatedSession: StudySessionWithRelations = {
      ...mockSessions[0]!,
      durationMinutes: 75,
      notes: 'Thermodynamics problems (extended review)',
    };

    vi.mocked(updateStudySession).mockResolvedValue({
      data: updatedSession,
      error: null,
    });

    render(
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('cell', { name: 'Physics' })).toBeInTheDocument();
    });

    const editBtn = screen.getByRole('button', { name: /edit session on 2026-10-07/i });
    await user.click(editBtn);

    // Edit modal should open
    expect(screen.getByRole('heading', { name: /edit study session/i })).toBeInTheDocument();

    const durationInput = screen.getByLabelText(/duration \(minutes\)/i);
    await user.clear(durationInput);
    await user.type(durationInput, '75');

    const saveBtn = screen.getByRole('button', { name: /save corrections/i });
    await user.click(saveBtn);

    expect(updateStudySession).toHaveBeenCalledWith(
      's-1',
      expect.objectContaining({
        durationMinutes: 75,
      })
    );
  });

  it('prompts user confirmation and deletes session on confirm, updating ledger and KPIs', async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.mocked(deleteStudySession).mockResolvedValue({ data: null, error: null });

    render(
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('cell', { name: 'Physics' })).toBeInTheDocument();
      expect(screen.getByRole('cell', { name: 'Chemistry' })).toBeInTheDocument();
    });

    const deleteBtn = screen.getByRole('button', { name: /delete session on 2026-10-07/i });
    await user.click(deleteBtn);

    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringContaining('permanently delete this study session')
    );
    expect(deleteStudySession).toHaveBeenCalledWith('s-1');

    await waitFor(() => {
      expect(screen.queryByRole('cell', { name: 'Physics' })).not.toBeInTheDocument();
      expect(screen.getByRole('cell', { name: 'Chemistry' })).toBeInTheDocument();
    });

    confirmSpy.mockRestore();
  });

  it('cancels deletion when user declines confirmation dialog without calling service', async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);

    render(
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('cell', { name: 'Physics' })).toBeInTheDocument();
    });

    const deleteBtn = screen.getByRole('button', { name: /delete session on 2026-10-07/i });
    await user.click(deleteBtn);

    expect(confirmSpy).toHaveBeenCalled();
    expect(deleteStudySession).not.toHaveBeenCalled();
    expect(screen.getByRole('cell', { name: 'Physics' })).toBeInTheDocument();

    confirmSpy.mockRestore();
  });

  it('retains session in local state and surfaces error notice when deletion fails', async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.mocked(deleteStudySession).mockResolvedValue({
      data: null,
      error: 'Unable to reach the database. Please verify your connection.',
    });

    render(
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('cell', { name: 'Physics' })).toBeInTheDocument();
    });

    const deleteBtn = screen.getByRole('button', { name: /delete session on 2026-10-07/i });
    await user.click(deleteBtn);

    expect(deleteStudySession).toHaveBeenCalledWith('s-1');

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Unable to reach the database. Please verify your connection.'
      );
    });

    // Session must still be present in the table
    expect(screen.getByRole('cell', { name: 'Physics' })).toBeInTheDocument();

    confirmSpy.mockRestore();
  });

  it('closes session detail drawer when session is deleted from within the drawer', async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.mocked(deleteStudySession).mockResolvedValue({ data: null, error: null });

    render(
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('cell', { name: 'Physics' })).toBeInTheDocument();
    });

    // Open detail drawer
    const inspectBtn = screen.getByRole('button', { name: /inspect session on 2026-10-07/i });
    await user.click(inspectBtn);

    expect(screen.getByText(/session audit detail/i)).toBeInTheDocument();

    // Click delete in drawer footer
    const drawerDeleteBtn = screen.getByRole('button', { name: /^delete$/i });
    await user.click(drawerDeleteBtn);

    expect(deleteStudySession).toHaveBeenCalledWith('s-1');

    await waitFor(() => {
      // Drawer should be closed
      expect(screen.queryByText(/session audit detail/i)).not.toBeInTheDocument();
      // Session should be removed
      expect(screen.queryByRole('cell', { name: 'Physics' })).not.toBeInTheDocument();
    });

    confirmSpy.mockRestore();
  });
});
