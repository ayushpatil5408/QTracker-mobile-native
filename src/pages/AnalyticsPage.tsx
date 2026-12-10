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
import { ACTIVITY_PURPOSES } from '@/components/sessions/activityPurposeOptions';
import { sessionHasActivityPurpose } from '@/lib/activityBlocks';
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
  ActivityPurpose,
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
  const [purposeFilter, setPurposeFilter] = useState<ActivityPurpose | 'all'>('all');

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

  const filterDefinition: AnalyticsFilters = useMemo(() => {
    const isCustom = activeWindow === 'custom';
    const hasValidCustomDates =
      isCustom && customStart && customEnd && customStart <= customEnd;

    return {
      timeWindow: activeWindow,
      startDate: hasValidCustomDates ? customStart : undefined,
      endDate: hasValidCustomDates ? customEnd : undefined,
      subjectId: subjectFilter,
      examId:
        examFilter === 'no_exam' ? 'no_exam' : examFilter === 'all' ? 'all' : examFilter,
    };
  }, [activeWindow, customStart, customEnd, subjectFilter, examFilter]);

  const purposeScopedSessions = useMemo(() => {
    if (purposeFilter === 'all') return allSessions;
    return allSessions.filter((s) => sessionHasActivityPurpose(s, purposeFilter));
  }, [allSessions, purposeFilter]);

  const analyticsResult = useMemo(() => {
    return computeAnalytics(purposeScopedSessions, filterDefinition);
  }, [purposeScopedSessions, filterDefinition]);

  const currentPeriodSessions = useMemo(
    () => filterSessions(purposeScopedSessions, filterDefinition).current,
    [purposeScopedSessions, filterDefinition]
  );

  const { summary, comparison, outcomeTotals, hasAnySessions, hasSufficientQuestionData } =
    analyticsResult;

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
    const purposeLabel =
      purposeFilter === 'all'
        ? 'All Activities'
        : ACTIVITY_PURPOSES.find((p) => p.id === purposeFilter)?.label || 'Activity';

    return `${subLabel} • ${exLabel} • ${purposeLabel}`;
  }, [subjectFilter, examFilter, purposeFilter, subjects, exams]);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-line">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="label-micro text-ink-muted-aa flex items-center gap-1.5">
              <span className="signal-dot" aria-hidden="true" />
              <span>Longitudinal Intelligence</span>
              {isLoading && (
                <Loader2
                  className="w-3.5 h-3.5 animate-spin text-ink inline"
                  aria-label="Loading updates"
                />
              )}
            </span>
            <span className="text-ink-muted-aa">/</span>
            <span className="text-xs font-mono text-ink-muted-aa">
              Multi-Dimensional Analytics
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Performance Analytics
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted-aa leading-relaxed max-w-2xl">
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
          className="p-4 rounded-card bg-signal/15 border border-signal/35 text-signal-text text-xs sm:text-sm flex items-start justify-between gap-3"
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
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 label-micro text-ink-muted-aa mr-1">
                <Filter className="w-4 h-4 text-ink" />
                <span>Dimensions:</span>
              </div>

              {/* Subject Dimension */}
              <div className="w-40 sm:w-44">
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

              {/* Exam Dimension */}
              <div className="w-44 sm:w-48">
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

              {/* Activity Purpose Filter */}
              <div className="w-44">
                <Select
                  value={purposeFilter}
                  onChange={(e) =>
                    setPurposeFilter(e.target.value as ActivityPurpose | 'all')
                  }
                  options={[
                    { value: 'all', label: 'All Activities' },
                    ...ACTIVITY_PURPOSES.map((p) => ({ value: p.id, label: p.label })),
                  ]}
                  aria-label="Filter analytics by activity purpose"
                />
              </div>

              <Badge variant="outline" size="sm" className="hidden xl:inline-flex">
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

          {activeWindow === 'custom' && (
            <div className="pt-3 border-t border-line flex flex-wrap items-center gap-4 text-xs">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-ink" />
                <span className="font-semibold text-ink">Custom Academic Dates:</span>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="custom-start-date" className="text-ink-muted-aa">
                  From:
                </label>
                <input
                  id="custom-start-date"
                  type="date"
                  value={customStart}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-control border border-line bg-surface-2 text-ink font-mono focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
                />
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="custom-end-date" className="text-ink-muted-aa">
                  To:
                </label>
                <input
                  id="custom-end-date"
                  type="date"
                  value={customEnd}
                  onChange={(e) => handleEndDateChange(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-control border border-line bg-surface-2 text-ink font-mono focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
                />
              </div>

              {customDateError ? (
                <span className="text-signal-text font-medium">{customDateError}</span>
              ) : (
                <span className="text-ink-muted-aa text-[11px]">
                  Academic dates are compared as calendar days without timezone distortion.
                </span>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Top-Level Canonical Performance Summary KPIs */}
      <section aria-label="Analytical Summary Metrics" className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="label-micro text-ink-muted-aa">
            Performance Summary ({scopeLabel})
          </h2>
          <Badge variant="outline" size="sm">
            Canonical Formulas
          </Badge>
        </div>

        <div className="stagger grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          <Stat
            label="Study Time"
            value={hasAnySessions ? formatDuration(summary.totalStudyMinutes) : '0m'}
            subValue={
              hasAnySessions
                ? `${summary.totalSessions} session${summary.totalSessions === 1 ? '' : 's'}`
                : 'No study'
            }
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
            subValue="Attempted / MCQ Hours"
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
        {/* Study Time by Activity */}
        <ActivityBreakdownCard
          sessions={currentPeriodSessions}
          title="Study Time by Activity"
          description="Breakdown across MCQ practice, video lectures, note making, revision, and custom blocks"
        />

        {/* Row 1: Primary Trends (Accuracy Curve & Study Time Bar) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-control bg-surface-2 border border-line text-ink shrink-0">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div>
                  <CardTitle>Period Accuracy &amp; Volume Trajectory</CardTitle>
                  <CardDescription>
                    Weighted MCQ accuracy calculated as Total Correct / Total Attempted × 100
                  </CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <PeriodComparisonBadge comparison={comparison} metric="accuracy" />
                <Badge variant="primary" size="sm" className="font-mono">
                  {summary.metrics.accuracy !== null ? `${summary.metrics.accuracy}%` : 'N/A'}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="rounded-control border border-line bg-canvas/50 p-4">
                {hasSufficientQuestionData ? (
                  <AccuracyTrendChart points={analyticsResult.trendPoints} height={230} />
                ) : (
                  <div className="h-56 flex flex-col items-center justify-center text-center p-4">
                    <EmptyState
                      icon={<BarChart3 className="w-5 h-5 text-ink-muted-aa" />}
                      title="No Analytics Records Found"
                      description="Log MCQ study sessions under this dimensional filter to compute weighted accuracy curves and volume aggregates."
                      compact={true}
                      className="border-none bg-transparent my-0"
                    />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-control bg-surface-2 text-ink border border-line shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <CardTitle>Daily Study Time Allocation</CardTitle>
                  <CardDescription>
                    All-activity duration minutes per calendar day
                  </CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <PeriodComparisonBadge comparison={comparison} metric="studyTime" />
                <Badge variant="outline" size="sm" className="font-mono">
                  {formatDuration(summary.totalStudyMinutes)}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="rounded-control border border-line bg-canvas/50 p-4">
                <StudyTimeTrendChart points={analyticsResult.trendPoints} height={230} />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Row 2: Question Outcomes & Volume-Accuracy Relationship */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-control bg-surface-2 border border-line text-ink shrink-0">
                  <PieChart className="w-4 h-4" />
                </div>
                <div>
                  <CardTitle>Question Outcome Composition</CardTitle>
                  <CardDescription>
                    Proportions of Correct, Wrong, and Skipped questions
                  </CardDescription>
                </div>
              </div>
              <Badge variant="outline" size="sm" className="font-mono">
                Outcomes: {outcomeTotals.total}
              </Badge>
            </CardHeader>
            <CardContent>
              <div className="rounded-control border border-line bg-canvas/50 p-4">
                <QuestionOutcomeComposition
                  outcomes={outcomeTotals}
                  attempted={summary.metrics.attempted}
                  accuracy={summary.metrics.accuracy}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-control bg-surface-2 border border-line text-ink shrink-0">
                  <Target className="w-4 h-4" />
                </div>
                <div>
                  <CardTitle>Accuracy &amp; Volume Trajectory</CardTitle>
                  <CardDescription>
                    Correlation between MCQ solving volume and weighted accuracy
                  </CardDescription>
                </div>
              </div>
              <Badge variant="outline" size="sm">
                Dual Axis · MCQ
              </Badge>
            </CardHeader>
            <CardContent>
              <div className="rounded-control border border-line bg-canvas/50 p-4">
                <AccuracyVolumeRelationshipChart
                  points={analyticsResult.trendPoints}
                  height={215}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Row 3: Dimensional Breakdowns */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-control bg-surface-2 border border-line text-ink shrink-0">
                  <SlidersHorizontal className="w-4 h-4" />
                </div>
                <div>
                  <CardTitle>Subject Performance Matrix</CardTitle>
                  <CardDescription>
                    Effort share, attempt volume, weighted accuracy, and velocity by subject
                  </CardDescription>
                </div>
              </div>
              <Badge variant="outline" size="sm" className="font-mono">
                {analyticsResult.subjectBreakdown.length} Subjects
              </Badge>
            </CardHeader>
            <CardContent>
              <div className="rounded-control border border-line bg-canvas/50 p-2">
                <SubjectPerformanceMatrix subjects={analyticsResult.subjectBreakdown} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-control bg-surface-2 border border-line text-ink shrink-0">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <CardTitle>Exam Stream Allocation</CardTitle>
                  <CardDescription>
                    Comparative metrics across target exam streams and general study
                  </CardDescription>
                </div>
              </div>
              <Badge variant="outline" size="sm" className="font-mono">
                {analyticsResult.examBreakdown.length} Streams
              </Badge>
            </CardHeader>
            <CardContent>
              <div className="rounded-control border border-line bg-canvas/50 p-2">
                <ExamPerformanceMatrix exams={analyticsResult.examBreakdown} />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
