import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES, TIME_WINDOWS } from '@/lib/constants';
import {
  Stat,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Tabs,
  Button,
  Badge,
} from '@/components/ui';
import { EmptyState } from '@/components/feedback/EmptyState';
import {
  AccuracyTrendChart,
  StudyTimeTrendChart,
  PeriodComparisonBadge,
} from '@/components/analytics';
import { ActivityBreakdownCard } from '@/components/analytics/ActivityBreakdownCard';
import { ActivityPurposeBadge } from '@/components/sessions/ActivityPurposeBadge';
import { ACTIVITY_PURPOSES } from '@/components/sessions/activityPurposeOptions';
import { formatDuration, formatPercentage } from '@/lib/formatters';
import { calculateAttempted, calculateAccuracy } from '@/lib/metrics';
import { isQuestionSession, resolveSessionBlocks } from '@/lib/activityBlocks';
import {
  listStudySessions,
  listSubjects,
  listExams,
  computeAnalytics,
  filterSessions,
  listNotifications,
  markNotificationRead,
  processAndPersistAlerts,
  parseNotificationBody,
} from '@/services';
import type {
  StudySessionWithRelations,
  Subject,
  Exam,
  AnalyticsTimeWindow,
  Notification,
} from '@/types';
import {
  Clock,
  Target,
  Percent,
  CheckCircle2,
  PlusCircle,
  TrendingUp,
  ShieldAlert,
  ArrowRight,
  BookOpen,
  Award,
  Calendar,
  AlertCircle,
  Loader2,
  Check,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const DashboardPage: React.FC = () => {
  const [activeWindow, setActiveWindow] = useState<string>('today');
  const [trendMetric, setTrendMetric] = useState<'accuracy' | 'studyTime'>('accuracy');
  const [allSessions, setAllSessions] = useState<StudySessionWithRelations[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const todayFormatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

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

  const loadDashboardData = useCallback(async (isMountedRef?: { current: boolean }) => {
    setIsLoading(true);
    setErrorMessage(null);

    const [sessionsRes, notifsRes] = await Promise.all([
      listStudySessions({}),
      listNotifications(),
    ]);

    if (isMountedRef && !isMountedRef.current) return;

    if (sessionsRes.error) {
      setErrorMessage(sessionsRes.error);
    } else {
      const retrieved = sessionsRes.data ?? [];
      setAllSessions(retrieved);

      processAndPersistAlerts(retrieved)
        .then((alertRes) => {
          if (alertRes.data && alertRes.data.length > 0) {
            listNotifications().then((fresh) => {
              if (fresh.data && (!isMountedRef || isMountedRef.current)) {
                setNotifications(fresh.data);
              }
            });
          }
        })
        .catch(() => {});
    }

    if (notifsRes.data) {
      setNotifications(notifsRes.data);
    }

    setIsLoading(false);
  }, []);

  const handleMarkObservationRead = async (id: string) => {
    await markNotificationRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n))
    );
  };

  useEffect(() => {
    const isMountedRef = { current: true };
    loadDashboardData(isMountedRef);
    return () => {
      isMountedRef.current = false;
    };
  }, [loadDashboardData]);

  const mappedTimeWindow: AnalyticsTimeWindow = useMemo(() => {
    if (activeWindow === 'week') return '7d';
    if (activeWindow === 'month') return '30d';
    if (activeWindow === 'today') return 'today';
    return 'all_time';
  }, [activeWindow]);

  const analyticsResult = useMemo(() => {
    return computeAnalytics(allSessions, { timeWindow: mappedTimeWindow });
  }, [allSessions, mappedTimeWindow]);

  const currentPeriodSessions = useMemo(
    () => filterSessions(allSessions, { timeWindow: mappedTimeWindow }).current,
    [allSessions, mappedTimeWindow]
  );

  const { summary, comparison, outcomeTotals, hasAnySessions } = analyticsResult;
  const recentSessions = allSessions.slice(0, 5);

  const studyTimeSplitLine = useMemo(() => {
    if (!hasAnySessions || summary.totalStudyMinutes === 0) {
      return 'No study recorded in period';
    }
    const parts = ACTIVITY_PURPOSES.filter((p) => summary.purposeTotals[p.id] > 0).map(
      (p) => `${p.shortLabel} ${formatDuration(summary.purposeTotals[p.id])}`
    );
    if (parts.length > 0) {
      return parts.join(' · ');
    }
    return `${summary.totalSessions} session${summary.totalSessions === 1 ? '' : 's'} recorded`;
  }, [hasAnySessions, summary.purposeTotals, summary.totalSessions, summary.totalStudyMinutes]);

  const studyTimeTrend =
    comparison.hasComparison && comparison.studyTimeChangePercent !== null
      ? {
          direction: (comparison.studyTimeChangePercent > 0
            ? 'up'
            : comparison.studyTimeChangePercent < 0
              ? 'down'
              : 'neutral') as 'up' | 'down' | 'neutral',
          label: `${comparison.studyTimeChangePercent > 0 ? '+' : ''}${comparison.studyTimeChangePercent}% vs prior period`,
        }
      : undefined;

  const questionsTrend =
    comparison.hasComparison && comparison.questionsChangePercent !== null
      ? {
          direction: (comparison.questionsChangePercent > 0
            ? 'up'
            : comparison.questionsChangePercent < 0
              ? 'down'
              : 'neutral') as 'up' | 'down' | 'neutral',
          label: `${comparison.questionsChangePercent > 0 ? '+' : ''}${comparison.questionsChangePercent}% vs prior period`,
        }
      : undefined;

  const accuracyTrend =
    comparison.hasComparison && comparison.accuracyChangePp !== null
      ? {
          direction: (comparison.accuracyChangePp > 0
            ? 'up'
            : comparison.accuracyChangePp < 0
              ? 'down'
              : 'neutral') as 'up' | 'down' | 'neutral',
          label: `${comparison.accuracyChangePp > 0 ? '+' : ''}${comparison.accuracyChangePp} pp vs prior period`,
        }
      : undefined;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Dashboard Cockpit Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-line">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill label-micro bg-surface-2 border border-line-strong text-ink">
              <span className="signal-dot" aria-hidden="true" />
              Cockpit Live
            </span>
            <span className="text-ink-muted-aa">/</span>
            <span className="text-xs font-mono text-ink-muted-aa flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-ink-muted-aa" />
              {todayFormatted}
            </span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-ink">
            {getGreeting()}, Aspirant
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted-aa max-w-xl leading-relaxed">
            Your personal academic performance cockpit. Real-time study time measurement,
            question outcome metrics, and objective baseline monitoring.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link to={ROUTES.LOG_SESSION}>
            <Button
              variant="primary"
              size="md"
              leftIcon={<PlusCircle className="w-4 h-4" />}
              className="font-semibold"
            >
              Log Study Session
            </Button>
          </Link>
        </div>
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
              <span className="font-semibold block">Failed to Load Dashboard Data</span>
              <span>{errorMessage}</span>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => loadDashboardData()}>
            Retry
          </Button>
        </div>
      )}

      {/* KPI Performance Metrics Section */}
      <section aria-label="Key Performance Indicators" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="label-micro text-ink-muted-aa">
            Academic Metrics ({TIME_WINDOWS.find((w) => w.value === activeWindow)?.label})
          </h2>
          <Badge variant="outline" size="sm">
            Canonical Engine
          </Badge>
        </div>

        <div className="stagger grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Stat
            label="Study Time"
            value={hasAnySessions ? formatDuration(summary.totalStudyMinutes) : '0m'}
            subValue={studyTimeSplitLine}
            trend={studyTimeTrend}
            icon={<Clock className="w-4 h-4" />}
            isEmpty={!hasAnySessions || summary.totalStudyMinutes === 0}
          />
          <Stat
            label="Questions"
            value={hasAnySessions ? String(summary.metrics.attempted) : '0'}
            subValue={
              hasAnySessions
                ? `${outcomeTotals.correct} correct • ${outcomeTotals.wrong} wrong • ${outcomeTotals.skipped} skipped`
                : '0 correct • 0 wrong • 0 skipped'
            }
            trend={questionsTrend}
            icon={<Target className="w-4 h-4" />}
            isEmpty={!hasAnySessions || summary.metrics.attempted === 0}
          />
          <Stat
            label="Accuracy"
            value={formatPercentage(summary.metrics.accuracy)}
            subValue={
              summary.metrics.accuracy !== null
                ? 'Weighted correct / attempted'
                : 'Requires recorded attempts'
            }
            trend={accuracyTrend}
            icon={<Percent className="w-4 h-4" />}
            isEmpty={summary.metrics.accuracy === null}
          />
          <Stat
            label="Target Completion"
            value={formatPercentage(summary.metrics.targetCompletion)}
            subValue={
              summary.metrics.targetCompletion !== null
                ? 'Attempted vs daily targets'
                : 'No active target in period'
            }
            icon={<CheckCircle2 className="w-4 h-4" />}
            isEmpty={summary.metrics.targetCompletion === null}
          />
        </div>
      </section>

      {/* Main Analysis Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
        {/* Left Column (2 Cols) */}
        <div className="lg:col-span-2 space-y-6 sm:space-y-8">
          {/* Performance Trend Area */}
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle>Performance Trend</CardTitle>
                <CardDescription>
                  Empirical accuracy and study time across selected timeframe
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex bg-surface-2 p-0.5 rounded-pill border border-line">
                  <button
                    type="button"
                    onClick={() => setTrendMetric('accuracy')}
                    className={cn(
                      'px-3 py-1 text-xs font-medium rounded-pill transition-colors press',
                      trendMetric === 'accuracy'
                        ? 'bg-surface-hover text-ink font-semibold border border-line-strong'
                        : 'text-ink-muted-aa hover:text-ink'
                    )}
                  >
                    Accuracy
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrendMetric('studyTime')}
                    className={cn(
                      'px-3 py-1 text-xs font-medium rounded-pill transition-colors press',
                      trendMetric === 'studyTime'
                        ? 'bg-surface-hover text-ink font-semibold border border-line-strong'
                        : 'text-ink-muted-aa hover:text-ink'
                    )}
                  >
                    Duration
                  </button>
                </div>
                <Tabs
                  tabs={TIME_WINDOWS.map((w) => ({ id: w.value, label: w.label }))}
                  activeTab={activeWindow}
                  onChange={setActiveWindow}
                  size="sm"
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {hasAnySessions ? (
                <>
                  {/* Summary Metric Strip */}
                  <div className="grid grid-cols-3 gap-3 p-3.5 rounded-control border border-line bg-surface-2/60">
                    <div>
                      <span className="label-micro text-ink-muted-aa block">
                        Active Days
                      </span>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xl font-dot text-ink num">
                          {summary.activeStudyDays}
                        </span>
                        <PeriodComparisonBadge
                          comparison={comparison}
                          metric="activeDays"
                          compact={true}
                        />
                      </div>
                    </div>
                    <div>
                      <span className="label-micro text-ink-muted-aa block">
                        Velocity
                      </span>
                      <span className="text-xl font-dot text-ink num mt-1 block">
                        {summary.metrics.questionsPerHour != null
                          ? `${summary.metrics.questionsPerHour}/hr`
                          : 'N/A'}
                      </span>
                    </div>
                    <div>
                      <span className="label-micro text-ink-muted-aa block">
                        Total Effort
                      </span>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xl font-dot text-data-correct num">
                          {formatDuration(summary.totalStudyMinutes)}
                        </span>
                        <PeriodComparisonBadge
                          comparison={comparison}
                          metric="studyTime"
                          compact={true}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Chart Canvas */}
                  <div className="p-3 rounded-control border border-line bg-canvas/50">
                    {trendMetric === 'accuracy' ? (
                      <AccuracyTrendChart
                        points={analyticsResult.trendPoints}
                        height={220}
                      />
                    ) : (
                      <StudyTimeTrendChart
                        points={analyticsResult.trendPoints}
                        height={220}
                      />
                    )}
                  </div>

                  {/* Observational Context Footer */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-ink-muted-aa gap-2 pt-2 border-t border-line">
                    <span>
                      Aggregated across {summary.totalSessions} valid session
                      {summary.totalSessions === 1 ? '' : 's'}. Weighted canonical metrics.
                    </span>
                    <Link
                      to={ROUTES.ANALYTICS}
                      className="text-ink hover:underline font-medium inline-flex items-center gap-1"
                    >
                      <span>Deep Longitudinal Analysis</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </>
              ) : (
                <EmptyState
                  icon={<TrendingUp className="w-5 h-5 stroke-[1.75]" />}
                  title="No Performance Trend Data"
                  description="Once you record study sessions with question outcomes, QTracker will render your accuracy curve and duration bars across this timeframe."
                  action={
                    <Link to={ROUTES.LOG_SESSION}>
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<PlusCircle className="w-3.5 h-3.5" />}
                      >
                        Record First Session
                      </Button>
                    </Link>
                  }
                  className="border-none bg-transparent my-0 p-6"
                  compact={true}
                />
              )}
            </CardContent>
          </Card>

          {/* Study Time by Purpose Breakdown */}
          <ActivityBreakdownCard sessions={currentPeriodSessions} />

          {/* Recent Activity Section */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-control bg-surface-2 border border-line text-ink">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <CardTitle>Recent Activity</CardTitle>
                  <CardDescription>
                    Latest chronological study sessions from local SQLite database
                  </CardDescription>
                </div>
              </div>
              <Link to={ROUTES.HISTORY}>
                <Button
                  variant="ghost"
                  size="sm"
                  rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                  className="text-xs"
                >
                  Full History
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              <div className="rounded-control border border-line overflow-x-auto">
                <div className="min-w-[540px]">
                <div className="grid grid-cols-5 gap-2 px-4 py-2.5 bg-surface-2 border-b border-line label-micro text-ink-muted-aa">
                  <span>Date</span>
                  <span>Subject &amp; Purpose</span>
                  <span>Exam Stream</span>
                  <span>Duration</span>
                  <span className="text-right">Accuracy</span>
                </div>
                {isLoading ? (
                  <div className="p-8 text-center text-xs text-ink-muted-aa flex justify-center items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-ink" />
                    Loading recent sessions...
                  </div>
                ) : recentSessions.length === 0 ? (
                  <div className="p-6 bg-surface-1">
                    <EmptyState
                      icon={<BookOpen className="w-5 h-5 stroke-[1.5]" />}
                      title="No Study Sessions Yet"
                      description="Your logged study sessions will be recorded here with durations, question counts, and derived accuracy."
                      action={
                        <Link to={ROUTES.LOG_SESSION}>
                          <Button variant="primary" size="sm">
                            Log Your First Session
                          </Button>
                        </Link>
                      }
                      compact={true}
                      className="border-none bg-transparent my-0"
                    />
                  </div>
                ) : (
                  <div className="divide-y divide-line bg-surface-1">
                    {recentSessions.map((session) => {
                      const blocks = resolveSessionBlocks(session);
                      const hasMcq = isQuestionSession(session);
                      const correct = session.correctQuestions ?? 0;
                      const wrong = session.wrongQuestions ?? 0;
                      const attempted = calculateAttempted(correct, wrong);
                      const accuracy = hasMcq ? calculateAccuracy(correct, attempted) : null;

                      return (
                        <div
                          key={session.id}
                          className="grid grid-cols-5 gap-2 px-4 py-3 text-xs items-center hover:bg-surface-2/60 transition-colors"
                        >
                          <span className="font-mono text-ink-secondary">
                            {session.studyDate}
                          </span>
                          <div className="min-w-0 space-y-1">
                            <span
                              title={session.subject?.name ?? 'General'}
                              className="font-medium text-ink truncate block"
                            >
                              {session.subject?.name ?? 'General'}
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {blocks.map((block) => (
                                <ActivityPurposeBadge
                                  key={block.id}
                                  purpose={block.purpose}
                                  customLabel={block.customLabel}
                                  compact={true}
                                />
                              ))}
                            </div>
                          </div>
                          <span className="text-ink-secondary truncate">
                            {session.exam?.name ? (
                              <Badge variant="outline" size="sm">
                                {session.exam.name}
                              </Badge>
                            ) : (
                              <span className="text-ink-muted-aa">No Exam</span>
                            )}
                          </span>
                          <span className="font-mono text-ink num">
                            {formatDuration(session.durationMinutes)}
                          </span>
                          <span className="text-right font-mono font-semibold num">
                            {accuracy !== null ? (
                              <span
                                className={
                                  accuracy >= 75
                                    ? 'text-data-correct'
                                    : accuracy >= 50
                                      ? 'text-data-skipped'
                                      : 'text-signal-text'
                                }
                              >
                                {formatPercentage(accuracy)}
                              </span>
                            ) : (
                              <span className="text-ink-muted-aa font-normal">—</span>
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Performance Alerts & Subject/Exam Context */}
        <div className="space-y-6 sm:space-y-8">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-control bg-signal/15 border border-signal/35 text-signal-text">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <CardTitle>Performance Alerts</CardTitle>
                  <CardDescription>
                    Autonomous statistical deviations
                  </CardDescription>
                </div>
              </div>
              <Badge variant="outline" size="sm" className="font-mono">
                {notifications.filter((n) => !n.readAt).length > 0
                  ? `${notifications.filter((n) => !n.readAt).length} Unread`
                  : 'Baseline Normal'}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              {notifications.length > 0 ? (
                <div className="space-y-3">
                  {notifications.slice(0, 3).map((notif) => {
                    const parsed = parseNotificationBody(notif.body);
                    const isUnread = !notif.readAt;

                    return (
                      <div
                        key={notif.id}
                        className={cn(
                          'p-3 rounded-control border text-xs space-y-1.5 transition-colors',
                          isUnread
                            ? 'bg-surface-2 border-line-strong'
                            : 'bg-surface-1 border-line'
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 font-semibold text-ink">
                            {isUnread && (
                              <span className="signal-dot shrink-0" aria-hidden="true" />
                            )}
                            <span>{notif.title}</span>
                          </div>
                          {isUnread && (
                            <button
                              type="button"
                              onClick={() => handleMarkObservationRead(notif.id)}
                              className="text-[10px] text-ink-muted-aa hover:text-ink transition-colors flex items-center gap-0.5 shrink-0"
                              title="Mark as read"
                            >
                              <Check className="w-3 h-3" />
                              <span>Mark read</span>
                            </button>
                          )}
                        </div>

                        <p className="text-[11px] text-ink-secondary leading-relaxed">
                          {parsed.displayText}
                        </p>

                        <div className="flex items-center justify-between text-[10px] text-ink-muted-aa pt-1 font-mono">
                          <span>{notif.relatedDate || notif.createdAt.split('T')[0]}</span>
                          <span className="capitalize">{notif.severity}</span>
                        </div>
                      </div>
                    );
                  })}

                  <div className="pt-1 flex items-center justify-between text-[11px]">
                    <span className="text-ink-muted-aa">
                      Showing latest {Math.min(3, notifications.length)} of {notifications.length} observation
                      {notifications.length === 1 ? '' : 's'}
                    </span>
                    <Link
                      to={ROUTES.INBOX}
                      className="text-ink hover:underline font-medium inline-flex items-center gap-1"
                    >
                      <span>Full Inbox</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={<ShieldAlert className="w-5 h-5 text-ink-muted-aa" />}
                  title="No Performance Alerts"
                  description="Statistically significant declines in accuracy (≥8 percentage points) or study volume (≥25% drop) will appear here once baseline data is established."
                  compact={true}
                  className="border-none bg-transparent my-0 p-1"
                />
              )}

              <div className="p-3 rounded-control bg-surface-2 border border-line text-[11px] text-ink-secondary space-y-1">
                <div className="font-semibold text-ink flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-data-correct" />
                  Objective Monitoring Policy
                </div>
                <p className="text-ink-muted-aa leading-relaxed">
                  QTracker observes and reports genuine shifts. It does not manufacture
                  daily alerts or unsolicited study advice.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-control bg-surface-2 border border-line text-ink">
                  <Award className="w-4 h-4" />
                </div>
                <div>
                  <CardTitle>Academic Streams</CardTitle>
                  <CardDescription>
                    Configured subjects and optional target exams
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="label-micro text-ink-muted-aa">
                    Core Subjects ({subjects.length})
                  </span>
                  <Link
                    to={ROUTES.LOG_SESSION}
                    className="text-ink hover:underline text-[11px] font-medium"
                  >
                    + Add
                  </Link>
                </div>
                {subjects.length === 0 ? (
                  <div className="p-3 rounded-control bg-surface-2 border border-line text-xs text-ink-muted-aa flex items-center justify-between">
                    <span>No subjects registered</span>
                    <Link
                      to={ROUTES.LOG_SESSION}
                      className="text-ink hover:underline text-[11px] font-medium"
                    >
                      Create
                    </Link>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {subjects.map((sub) => (
                      <Badge
                        key={sub.id}
                        variant="default"
                        size="sm"
                        title={sub.name}
                        className="max-w-full truncate"
                      >
                        {sub.name}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-line">
                <div className="flex items-center justify-between">
                  <span className="label-micro text-ink-muted-aa">
                    Exam Profiles ({exams.length})
                  </span>
                  <Badge variant="outline" size="sm">
                    Optional
                  </Badge>
                </div>
                {exams.length === 0 ? (
                  <div className="p-3 rounded-control bg-surface-2 border border-line text-xs text-ink-muted-aa flex items-center justify-between">
                    <span>General Study (No Exam)</span>
                    <Award className="w-4 h-4 text-ink-muted-aa" />
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {exams.map((ex) => (
                      <Badge key={ex.id} variant="default" size="sm">
                        {ex.name}
                      </Badge>
                    ))}
                  </div>
                )}
                <p className="text-[10px] text-ink-muted-aa">
                  Exams are never mandatory in QTracker. Sessions remain valid as general
                  academic work.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
