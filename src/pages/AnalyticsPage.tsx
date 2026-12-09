import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/lib/constants';
import {
  Stat,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Tabs,
  Select,
  Button,
  Badge,
} from '@/components/ui';
import { EmptyState } from '@/components/feedback/EmptyState';
import {
  AccuracyTrendChart,
  StudyTimeTrendChart,
  QuestionOutcomeComposition,
  SubjectPerformanceMatrix,
  ExamPerformanceMatrix,
  AccuracyVolumeRelationshipChart,
  PeriodComparisonBadge,
} from '@/components/analytics';
import { ActivityBreakdownCard } from '@/components/analytics/ActivityBreakdownCard';
import { formatDuration, formatPercentage } from '@/lib/formatters';
import {
  listStudySessions,
  listSubjects,
  listExams,
  computeAnalytics,
  filterSessions,
  formatYMD,
  addDays,
} from '@/services';
import type {
  StudySessionWithRelations,
  Subject,
  Exam,
  AnalyticsTimeWindow,
  AnalyticsFilters,
} from '@/types';
import {
  BarChart3,
  PlusCircle,
  Filter,
  PieChart,
  Clock,
  Target,
  Percent,
  Calendar,
  AlertCircle,
  Loader2,
  CalendarDays,
  Gauge,
  SlidersHorizontal,
  Layers,
} from 'lucide-react';

export const AnalyticsPage: React.FC = () => {
  const [activeWindow, setActiveWindow] = useState<AnalyticsTimeWindow>('30d');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [examFilter, setExamFilter] = useState<string>('all');

  // Custom date range state (defaults to past 14 days to today)
  const todayStr = useMemo(() => formatYMD(new Date()), []);
  const defaultStartStr = useMemo(() => formatYMD(addDays(new Date(), -13)), []);
  const [customStart, setCustomStart] = useState<string>(defaultStartStr);
  const [customEnd, setCustomEnd] = useState<string>(todayStr);
  const [customDateError, setCustomDateError] = useState<string | null>(null);

  const [allSessions, setAllSessions] = useState<StudySessionWithRelations[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const analyticsWindows = [
    { id: 'today', label: 'Today' },
    { id: '7d', label: '7 Days' },
    { id: '30d', label: '30 Days' },
    { id: 'custom', label: 'Custom' },
    { id: 'all_time', label: 'All Time' },
  ];

  // Load subject/exam dimensions
  useEffect(() => {
    let isMounted = true;
    async function loadStreams() {
      const [subjectsRes, examsRes] = await Promise.all([
        listSubjects({ status: 'active' }),
        listExams({ status: 'active' }),
      ]);
      if (!isMounted) return;
      if (subjectsRes.data) setSubjects(subjectsRes.data);
      if (examsRes.data) setExams(examsRes.data);
    }
    loadStreams();
    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch all persisted study sessions
  const loadSessionsData = useCallback(async (isMountedRef?: { current: boolean }) => {
    setIsLoading(true);
    setErrorMessage(null);

    const sessionsRes = await listStudySessions({});

    if (isMountedRef && !isMountedRef.current) return;

    if (sessionsRes.error) {
      setErrorMessage(sessionsRes.error);
    } else {
      setAllSessions(sessionsRes.data ?? []);
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    const isMountedRef = { current: true };
    loadSessionsData(isMountedRef);
    return () => {
      isMountedRef.current = false;
    };
  }, [loadSessionsData]);

  // Validate custom date range
  const handleStartDateChange = (val: string) => {
    setCustomStart(val);
    if (customEnd && val > customEnd) {
      setCustomDateError('Start date cannot be after end date.');
    } else {
      setCustomDateError(null);
    }
  };

  const handleEndDateChange = (val: string) => {
    setCustomEnd(val);
    if (customStart && customStart > val) {
      setCustomDateError('Start date cannot be after end date.');
    } else {
      setCustomDateError(null);
    }
  };

  // Build filter definition
  const filterDefinition: AnalyticsFilters = useMemo(() => {
    const isCustom = activeWindow === 'custom';
    const hasValidCustomDates = isCustom && customStart && customEnd && customStart <= customEnd;

    return {
      timeWindow: activeWindow,
      startDate: hasValidCustomDates ? customStart : undefined,
      endDate: hasValidCustomDates ? customEnd : undefined,
      subjectId: subjectFilter,
      examId: examFilter === 'no_exam' ? 'no_exam' : examFilter === 'all' ? 'all' : examFilter,
    };
  }, [activeWindow, customStart, customEnd, subjectFilter, examFilter]);

  // Execute canonical analytics computation
  const analyticsResult = useMemo(() => {
    return computeAnalytics(allSessions, filterDefinition);
  }, [allSessions, filterDefinition]);

  const currentPeriodSessions = useMemo(
    () => filterSessions(allSessions, filterDefinition).current,
    [allSessions, filterDefinition]
  );

  const { summary, comparison, outcomeTotals, hasAnySessions, hasSufficientQuestionData } =
    analyticsResult;

  // Selected scope badge text
  const scopeLabel = useMemo(() => {
    const subLabel =
      subjectFilter === 'all'
        ? 'All Subjects'
        : subjects.find((s) => s.id === subjectFilter)?.name || 'Subject';
    const exLabel =
      examFilter === 'all'
        ? 'All Exams'
        : examFilter === 'no_exam'
        ? 'No Exam'
        : exams.find((e) => e.id === examFilter)?.name || 'Exam';

    return `${subLabel} • ${exLabel}`;
  }, [subjectFilter, examFilter, subjects, exams]);

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-standard">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border/70">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5">
              <span>Longitudinal Intelligence</span>
              {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-primary inline" aria-label="Loading updates" />}
            </span>
            <span className="text-border">/</span>
            <span className="text-xs text-text-muted">Multi-Dimensional Analytics</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
            Performance Analytics
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary leading-relaxed max-w-2xl">
            Empirical study time measurement, weighted accuracy curves, question volume
            trajectories, and dimensional effort matrices.
          </p>
        </div>

        <Link to={ROUTES.LOG_SESSION} className="shrink-0">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<PlusCircle className="w-4 h-4" />}
          >
            Log Session
          </Button>
        </Link>
      </header>

      {/* Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-lg bg-danger/10 border border-danger/30 text-rose-400 text-xs sm:text-sm flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block">Failed to Retrieve Analytics Records</span>
              <span>{errorMessage}</span>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => loadSessionsData()}>
            Retry
          </Button>
        </div>
      )}

      {/* Analytical Dimension Toolbar */}
      <Card variant="glass">
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-text-muted uppercase tracking-wider mr-1">
                <Filter className="w-4 h-4 text-primary" />
                <span>Dimensions:</span>
              </div>

              {/* Subject Dimension */}
              <div className="w-44">
                <Select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  options={[
                    { value: 'all', label: 'All Subjects' },
                    ...subjects.map((s) => ({ value: s.id, label: s.name })),
                  ]}
                  aria-label="Filter analytics by subject"
                />
              </div>

              {/* Exam Dimension (supports No Exam) */}
              <div className="w-48">
                <Select
                  value={examFilter}
                  onChange={(e) => setExamFilter(e.target.value)}
                  options={[
                    { value: 'all', label: 'All Streams' },
                    { value: 'no_exam', label: 'General (No Exam)' },
                    ...exams.map((ex) => ({ value: ex.id, label: ex.name })),
                  ]}
                  aria-label="Filter analytics by target exam stream"
                />
              </div>

              <Badge variant="outline" size="sm" className="hidden sm:inline-flex">
                {scopeLabel}
              </Badge>
            </div>

            {/* Time Window Switcher */}
            <div className="flex items-center self-start lg:self-auto">
              <Tabs
                tabs={analyticsWindows}
                activeTab={activeWindow}
                onChange={(tabId) => setActiveWindow(tabId as AnalyticsTimeWindow)}
                size="sm"
              />
            </div>
          </div>

          {/* Custom Date Range Selector (conditionally revealed) */}
          {activeWindow === 'custom' && (
            <div className="pt-3 border-t border-border/60 flex flex-wrap items-center gap-4 text-xs">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-primary" />
                <span className="font-semibold text-text-primary">Custom Academic Dates:</span>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="custom-start-date" className="text-text-muted">
                  From:
                </label>
                <input
                  id="custom-start-date"
                  type="date"
                  value={customStart}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="px-2.5 py-1 text-xs rounded-md border border-border bg-surface text-text-primary font-mono focus:outline-hidden focus:border-primary"
                />
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="custom-end-date" className="text-text-muted">
                  To:
                </label>
                <input
                  id="custom-end-date"
                  type="date"
                  value={customEnd}
                  onChange={(e) => handleEndDateChange(e.target.value)}
                  className="px-2.5 py-1 text-xs rounded-md border border-border bg-surface text-text-primary font-mono focus:outline-hidden focus:border-primary"
                />
              </div>

              {customDateError ? (
                <span className="text-rose-400 font-medium">{customDateError}</span>
              ) : (
                <span className="text-text-muted/80 text-[11px]">
                  Academic dates are compared as calendar days without timezone distortion.
                </span>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Top-Level Canonical Performance Summary KPIs */}
      <section aria-label="Analytical Summary Metrics" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Performance Summary ({scopeLabel})
          </h2>
          <Badge variant="outline" size="sm">
            PRD Canonical Formulas
          </Badge>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          <Stat
            label="Study Time"
            value={hasAnySessions ? formatDuration(summary.totalStudyMinutes) : '0m'}
            subValue={hasAnySessions ? `${summary.totalSessions} sessions` : 'No study'}
            trend={
              comparison.hasComparison && comparison.studyTimeChangePercent !== null
                ? {
                    direction:
                      comparison.studyTimeChangePercent > 0
                        ? 'up'
                        : comparison.studyTimeChangePercent < 0
                        ? 'down'
                        : 'neutral',
                    label: `${comparison.studyTimeChangePercent > 0 ? '+' : ''}${comparison.studyTimeChangePercent}%`,
                  }
                : undefined
            }
            icon={<Clock className="w-3.5 h-3.5" />}
            isEmpty={!hasAnySessions || summary.totalStudyMinutes === 0}
          />
          <Stat
            label="Sessions"
            value={summary.totalSessions}
            subValue="Recorded study ledger"
            trend={
              comparison.hasComparison && comparison.sessionCountChange !== null
                ? {
                    direction:
                      comparison.sessionCountChange > 0
                        ? 'up'
                        : comparison.sessionCountChange < 0
                        ? 'down'
                        : 'neutral',
                    label: `${comparison.sessionCountChange > 0 ? '+' : ''}${comparison.sessionCountChange}`,
                  }
                : undefined
            }
            icon={<Calendar className="w-3.5 h-3.5" />}
            isEmpty={!hasAnySessions}
          />
          <Stat
            label="Attempted"
            value={summary.metrics.attempted}
            subValue={`${outcomeTotals.correct}C • ${outcomeTotals.wrong}W`}
            trend={
              comparison.hasComparison && comparison.questionsChangePercent !== null
                ? {
                    direction:
                      comparison.questionsChangePercent > 0
                        ? 'up'
                        : comparison.questionsChangePercent < 0
                        ? 'down'
                        : 'neutral',
                    label: `${comparison.questionsChangePercent > 0 ? '+' : ''}${comparison.questionsChangePercent}%`,
                  }
                : undefined
            }
            icon={<Target className="w-3.5 h-3.5" />}
            isEmpty={!hasAnySessions || summary.metrics.attempted === 0}
          />
          <Stat
            label="Accuracy"
            value={formatPercentage(summary.metrics.accuracy)}
            subValue="Weighted Correct / Att"
            trend={
              comparison.hasComparison && comparison.accuracyChangePp !== null
                ? {
                    direction:
                      comparison.accuracyChangePp > 0
                        ? 'up'
                        : comparison.accuracyChangePp < 0
                        ? 'down'
                        : 'neutral',
                    label: `${comparison.accuracyChangePp > 0 ? '+' : ''}${comparison.accuracyChangePp} pp`,
                  }
                : undefined
            }
            icon={<Percent className="w-3.5 h-3.5" />}
            isEmpty={summary.metrics.accuracy === null}
          />
          <Stat
            label="Velocity"
            value={
              summary.metrics.questionsPerHour != null
                ? `${summary.metrics.questionsPerHour}/h`
                : 'N/A'
            }
            subValue="Attempted / Study Hours"
            icon={<Gauge className="w-3.5 h-3.5" />}
            isEmpty={summary.metrics.questionsPerHour === null}
          />
          <Stat
            label="Active Days"
            value={summary.activeStudyDays}
            subValue="Distinct calendar days"
            trend={
              comparison.hasComparison && comparison.activeDaysChange !== null
                ? {
                    direction:
                      comparison.activeDaysChange > 0
                        ? 'up'
                        : comparison.activeDaysChange < 0
                        ? 'down'
                        : 'neutral',
                    label: `${comparison.activeDaysChange > 0 ? '+' : ''}${comparison.activeDaysChange}d`,
                  }
                : undefined
            }
            icon={<CalendarDays className="w-3.5 h-3.5" />}
            isEmpty={!hasAnySessions}
          />
        </div>
      </section>

      {/* Main Analytical Visualizations Grid */}
      <div className="space-y-6 sm:space-y-8">
          {/* Row 1: Primary Trends (Accuracy Curve & Study Time Bar) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
            {/* Chart 1: Period Accuracy & Volume Trajectory */}
            <Card variant="glass">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10 border border-primary/20 text-primary shrink-0 shadow-2xs">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <div>
                    <CardTitle>Period Accuracy & Volume Trajectory</CardTitle>
                    <CardDescription>
                      Weighted period accuracy calculated as Total Correct / Total Attempted × 100
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <PeriodComparisonBadge comparison={comparison} metric="accuracy" />
                  <Badge variant="primary" size="sm" className="font-numeric">
                    {summary.metrics.accuracy !== null ? `${summary.metrics.accuracy}%` : 'N/A'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-xl border border-white/[0.06] bg-surface-muted/20 backdrop-blur-xs p-4">
                  {hasSufficientQuestionData ? (
                    <AccuracyTrendChart points={analyticsResult.trendPoints} height={230} />
                  ) : (
                    <div className="h-56 flex flex-col items-center justify-center text-center p-4">
                      <EmptyState
                        icon={<BarChart3 className="w-5 h-5 text-text-muted" />}
                        title="No Analytics Records Found"
                        description="Log study sessions under this dimensional filter to compute weighted accuracy curves and volume aggregates."
                        compact={true}
                        className="border-none bg-transparent my-0"
                      />
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Chart 2: Daily Study Time Allocation */}
            <Card variant="glass">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-gradient-to-b from-[#1F4959] to-[#011425] text-white border border-white/15 shrink-0 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25),0_4px_10px_rgba(1,20,37,0.5)]">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <CardTitle>Daily Study Time Allocation</CardTitle>
                    <CardDescription>
                      Duration minutes per calendar day (active vs inactive days)
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <PeriodComparisonBadge comparison={comparison} metric="studyTime" />
                  <Badge variant="outline" size="sm" className="font-numeric">
                    {formatDuration(summary.totalStudyMinutes)}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-xl border border-white/[0.06] bg-surface-muted/20 backdrop-blur-xs p-4">
                  <StudyTimeTrendChart points={analyticsResult.trendPoints} height={230} />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Row 2: Question Outcomes & Volume-Accuracy Relationship */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
            {/* Chart 3: Question Outcome Composition */}
            <Card variant="glass">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 shrink-0 shadow-2xs">
                    <PieChart className="w-4 h-4" />
                  </div>
                  <div>
                    <CardTitle>Question Outcome Composition</CardTitle>
                    <CardDescription>
                      Proportions of Correct, Wrong, and Skipped questions
                    </CardDescription>
                  </div>
                </div>
                <Badge variant="outline" size="sm" className="font-numeric">
                  Outcomes: {outcomeTotals.total}
                </Badge>
              </CardHeader>
              <CardContent>
                <div className="rounded-xl border border-white/[0.06] bg-surface-muted/20 backdrop-blur-xs p-4">
                  <QuestionOutcomeComposition
                    outcomes={outcomeTotals}
                    attempted={summary.metrics.attempted}
                    accuracy={summary.metrics.accuracy}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Chart 4: Accuracy & Question Volume Relationship */}
            <Card variant="glass">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 shrink-0 shadow-2xs">
                    <Target className="w-4 h-4" />
                  </div>
                  <div>
                    <CardTitle>Accuracy & Volume Trajectory</CardTitle>
                    <CardDescription>
                      Correlation between question solving volume and weighted accuracy
                    </CardDescription>
                  </div>
                </div>
                <Badge variant="outline" size="sm">
                  Dual Axis
                </Badge>
              </CardHeader>
              <CardContent>
                <div className="rounded-xl border border-white/[0.06] bg-surface-muted/20 backdrop-blur-xs p-4">
                  <AccuracyVolumeRelationshipChart
                    points={analyticsResult.trendPoints}
                    height={215}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Row 3: Dimensional Breakdowns (Subject Performance & Exam Stream Performance) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
            {/* Breakdown 1: Subject Performance Matrix */}
            <Card variant="glass">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 shrink-0 shadow-2xs">
                    <SlidersHorizontal className="w-4 h-4" />
                  </div>
                  <div>
                    <CardTitle>Subject Performance Matrix</CardTitle>
                    <CardDescription>
                      Effort share, attempt volume, weighted accuracy, and velocity by subject
                    </CardDescription>
                  </div>
                </div>
                <Badge variant="outline" size="sm" className="font-numeric">
                  {analyticsResult.subjectBreakdown.length} Subjects
                </Badge>
              </CardHeader>
              <CardContent>
                <div className="rounded-xl border border-white/[0.06] bg-surface-muted/20 backdrop-blur-xs p-2">
                  <SubjectPerformanceMatrix
                    subjects={analyticsResult.subjectBreakdown}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Breakdown 2: Exam Performance Matrix (supports No Exam) */}
            <Card variant="glass">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-400 shrink-0 shadow-2xs">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <CardTitle>Exam Stream Allocation</CardTitle>
                    <CardDescription>
                      Comparative metrics across target exam streams and general study
                    </CardDescription>
                  </div>
                </div>
                <Badge variant="outline" size="sm" className="font-numeric">
                  {analyticsResult.examBreakdown.length} Streams
                </Badge>
              </CardHeader>
              <CardContent>
                <div className="rounded-xl border border-white/[0.06] bg-surface-muted/20 backdrop-blur-xs p-2">
                  <ExamPerformanceMatrix exams={analyticsResult.examBreakdown} />
                </div>
              </CardContent>
            </Card>
          </div>

          <ActivityBreakdownCard
            sessions={currentPeriodSessions}
            title="Time Allocation by Study Purpose"
            description="Combined breakdown of MCQs, video lectures, note-making, revision, and reading"
          />
        </div>
    </div>
  );
};
