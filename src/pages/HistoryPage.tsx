import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/lib/constants';
import { Button } from '@/components/ui';
import {
  listStudySessions,
  deleteStudySession,
  listSubjects,
  listExams,
  evaluateAndNotifyLocalAlerts,
} from '@/services';
import { triggerWarningHaptic } from '@/lib/haptics';
import type { StudySessionWithRelations, Subject, Exam } from '@/types';
import {
  filterHistorySessions,
  sortHistorySessions,
  computeHistorySummary,
  HistoryFilterBar,
  HistorySummaryStrip,
  HistoryTable,
  SessionDetailDrawer,
  SessionEditModal,
  type HistoryFilters,
  type HistorySortConfig,
} from '@/features/history';
import {
  PlusCircle,
  FileSpreadsheet,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

const DEFAULT_FILTERS: HistoryFilters = {
  dateRange: 'all_time',
  customStartDate: '',
  customEndDate: '',
  subjectId: 'all',
  examId: 'all',
  characteristic: 'all',
  activityPurpose: 'all',
  searchQuery: '',
};

const DEFAULT_SORT: HistorySortConfig = {
  field: 'date',
  direction: 'desc',
};

export const HistoryPage: React.FC = () => {
  // Database entities state
  const [sessions, setSessions] = useState<StudySessionWithRelations[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filter & Sort State
  const [filters, setFilters] = useState<HistoryFilters>(DEFAULT_FILTERS);
  const [sort, setSort] = useState<HistorySortConfig>(DEFAULT_SORT);

  // Drill-down & Edit Modals State
  const [selectedSession, setSelectedSession] = useState<StudySessionWithRelations | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [editingSession, setEditingSession] = useState<StudySessionWithRelations | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Load subjects and exams for filter dropdown options
  useEffect(() => {
    let isMounted = true;
    async function loadEntities() {
      try {
        const [subjectsRes, examsRes] = await Promise.all([
          listSubjects(),
          listExams(),
        ]);
        if (!isMounted) return;
        if (subjectsRes.data) setSubjects(subjectsRes.data);
        if (examsRes.data) setExams(examsRes.data);
      } catch {
        // Non-blocking: dropdowns will display empty or fallback options
      }
    }
    loadEntities();
    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch all sessions for authenticated user
  const fetchSessions = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    const res = await listStudySessions();
    if (res.error) {
      setErrorMessage(res.error);
    } else {
      setSessions(res.data ?? []);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  // Pure filtering and deterministic sorting using canonical history engine
  const processedSessions = useMemo(() => {
    const filtered = filterHistorySessions(sessions, filters);
    return sortHistorySessions(filtered, sort);
  }, [sessions, filters, sort]);

  // Filtered Summary KPI computation using canonical metric engine
  const summaryData = useMemo(() => {
    return computeHistorySummary(processedSessions);
  }, [processedSessions]);

  // Handlers for session actions
  const handleOpenDetail = (session: StudySessionWithRelations) => {
    setSelectedSession(session);
    setIsDrawerOpen(true);
  };

  const handleCloseDetail = () => {
    setIsDrawerOpen(false);
  };

  const handleOpenEdit = (session: StudySessionWithRelations) => {
    setEditingSession(session);
    setIsEditModalOpen(true);
  };

  const handleCloseEdit = () => {
    setIsEditModalOpen(false);
  };

  const handleSessionUpdated = (updatedSession: StudySessionWithRelations) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === updatedSession.id ? updatedSession : s))
    );
    // If the drawer is currently inspecting this session, update it in place
    if (selectedSession?.id === updatedSession.id) {
      setSelectedSession(updatedSession);
    }
    void evaluateAndNotifyLocalAlerts();
  };

  const handleDeleteSession = async (id: string) => {
    if (!window.confirm('Are you sure you want to permanently delete this study session record? This action cannot be undone.')) {
      return;
    }

    setDeletingId(id);
    const res = await deleteStudySession(id);
    if (res.error) {
      setErrorMessage(res.error);
    } else {
      setErrorMessage(null);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (selectedSession?.id === id) {
        setIsDrawerOpen(false);
        setSelectedSession(null);
      }
      void triggerWarningHaptic();
      void evaluateAndNotifyLocalAlerts();
    }
    setDeletingId(null);
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
  };

  return (
    <div className="space-y-5 sm:space-y-6 pb-12">
      {/* Cockpit Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-line">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="label-micro text-ink-muted-aa flex items-center gap-1.5">
              <span className="signal-dot" aria-hidden="true" />
              Audit Workspace
            </span>
            <span className="text-ink-muted-aa">/</span>
            <span className="text-xs font-mono text-ink-muted-aa">
              Permanent Activity Ledger
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Session History
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted-aa leading-relaxed max-w-2xl">
            Detailed investigation cockpit for past study sessions. Filter by date, stream,
            activity purpose, or characteristics, inspect canonical metrics, and correct recorded data.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchSessions()}
            disabled={isLoading}
            className="text-xs"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />}
            title="Refresh history records"
          >
            Refresh
          </Button>

          <Button
            variant="outline"
            size="sm"
            leftIcon={<FileSpreadsheet className="w-4 h-4" />}
            disabled
            title="CSV Export available in Settings"
            className="text-xs"
          >
            Export
          </Button>

          <Link to={ROUTES.LOG_SESSION}>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<PlusCircle className="w-4 h-4" />}
              className="text-xs"
            >
              Log Session
            </Button>
          </Link>
        </div>
      </header>

      {/* Error Alert with Retry */}
      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-card bg-signal/15 border border-signal/35 text-signal-text text-xs sm:text-sm flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block">Operation Notice</span>
              <span>{errorMessage}</span>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => fetchSessions()} className="text-xs">
            Retry
          </Button>
        </div>
      )}

      {/* Advanced Composable Filter Bar */}
      <HistoryFilterBar
        filters={filters}
        onChange={setFilters}
        onReset={handleResetFilters}
        subjects={subjects}
        exams={exams}
      />

      {/* Filtered Summary KPI Strip */}
      {sessions.length > 0 && (
        <HistorySummaryStrip
          summary={summaryData}
          totalUnfilteredCount={sessions.length}
        />
      )}

      {/* Audit Activity Table */}
      <HistoryTable
        sessions={processedSessions}
        totalUnfilteredCount={sessions.length}
        isLoading={isLoading}
        sort={sort}
        onSortChange={setSort}
        onSelectSession={handleOpenDetail}
        onEditSession={handleOpenEdit}
        onDeleteSession={handleDeleteSession}
        onResetFilters={handleResetFilters}
        deletingId={deletingId}
      />

      {/* Drill-down Investigation Drawer */}
      <SessionDetailDrawer
        session={selectedSession}
        isOpen={isDrawerOpen}
        onClose={handleCloseDetail}
        onEdit={(session) => {
          handleCloseDetail();
          handleOpenEdit(session);
        }}
        onDelete={handleDeleteSession}
      />

      {/* In-Place Session Correction Modal */}
      <SessionEditModal
        session={editingSession}
        isOpen={isEditModalOpen}
        onClose={handleCloseEdit}
        onUpdated={handleSessionUpdated}
        subjects={subjects}
        exams={exams}
      />
    </div>
  );
};
