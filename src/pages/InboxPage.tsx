import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/lib/constants';
import {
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
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  listStudySessions,
  processAndPersistAlerts,
  parseNotificationBody,
} from '@/services';
import type { Notification, AlertEvidence } from '@/types';
import { formatDuration } from '@/lib/formatters';
import {
  Inbox,
  CheckCheck,
  Sliders,
  ShieldAlert,
  Info,
  Calendar,
  Check,
  Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const InboxPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('all');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isProcessingMarkAll, setIsProcessingMarkAll] = useState<boolean>(false);

  const loadNotificationsData = useCallback(async (isMountedRef?: { current: boolean }) => {
    setIsLoading(true);

    const [notifsRes, sessionsRes] = await Promise.all([
      listNotifications(),
      listStudySessions({}),
    ]);

    if (isMountedRef && !isMountedRef.current) return;

    if (notifsRes.data) {
      setNotifications(notifsRes.data);
    }

    if (sessionsRes.data) {
      processAndPersistAlerts(sessionsRes.data)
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

    setIsLoading(false);
  }, []);

  useEffect(() => {
    const isMountedRef = { current: true };
    loadNotificationsData(isMountedRef);
    return () => {
      isMountedRef.current = false;
    };
  }, [loadNotificationsData]);

  const handleMarkRead = async (id: string) => {
    await markNotificationRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n))
    );
  };

  const handleMarkAllRead = async () => {
    setIsProcessingMarkAll(true);
    await markAllNotificationsRead();
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() }))
    );
    setIsProcessingMarkAll(false);
  };

  const unreadCount = notifications.filter((n) => !n.readAt).length;

  const tabs = [
    { id: 'all', label: `All (${notifications.length})` },
    { id: 'unread', label: `Unread (${unreadCount})` },
    {
      id: 'alerts',
      label: `Alerts (${notifications.filter((n) => n.type !== 'system').length})`,
    },
  ];

  const filteredNotifications = notifications.filter((n) => {
    if (activeTab === 'unread') return !n.readAt;
    if (activeTab === 'alerts') return n.type !== 'system';
    return true;
  });

  const renderEvidenceSummary = (evidence: AlertEvidence | null) => {
    if (!evidence) return null;

    if (evidence.type === 'accuracy_decline') {
      return (
        <div className="mt-2.5 p-3 rounded-control bg-surface-2 border border-line text-[11px] font-mono grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div>
            <span className="label-micro text-ink-muted-aa block">Current</span>
            <span className="font-semibold text-ink">{evidence.currentValue}%</span>
          </div>
          <div>
            <span className="label-micro text-ink-muted-aa block">Baseline</span>
            <span className="font-semibold text-ink-secondary">{evidence.baselineValue}%</span>
          </div>
          <div>
            <span className="label-micro text-ink-muted-aa block">Variance</span>
            <span className="font-bold text-signal-text">{evidence.deltaPp} pp</span>
          </div>
          <div>
            <span className="label-micro text-ink-muted-aa block">Attempts</span>
            <span className="font-semibold text-ink">{evidence.currentAttempted} Qs</span>
          </div>
        </div>
      );
    }

    if (evidence.type === 'study_time_decline') {
      return (
        <div className="mt-2.5 p-3 rounded-control bg-surface-2 border border-line text-[11px] font-mono grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div>
            <span className="label-micro text-ink-muted-aa block">Current 7d</span>
            <span className="font-semibold text-ink">
              {formatDuration(evidence.currentMinutes)}
            </span>
          </div>
          <div>
            <span className="label-micro text-ink-muted-aa block">Baseline 7d</span>
            <span className="font-semibold text-ink-secondary">
              {formatDuration(evidence.baselineMinutes)}
            </span>
          </div>
          <div>
            <span className="label-micro text-ink-muted-aa block">Variance</span>
            <span className="font-bold text-signal-text">{evidence.deltaPercent}%</span>
          </div>
          <div>
            <span className="label-micro text-ink-muted-aa block">Baseline Days</span>
            <span className="font-semibold text-ink">
              {evidence.baselineActiveDays} active
            </span>
          </div>
        </div>
      );
    }

    if (evidence.type === 'question_volume_decline') {
      return (
        <div className="mt-2.5 p-3 rounded-control bg-surface-2 border border-line text-[11px] font-mono grid grid-cols-3 gap-2">
          <div>
            <span className="label-micro text-ink-muted-aa block">Current Attempts</span>
            <span className="font-semibold text-ink">{evidence.currentAttempts}</span>
          </div>
          <div>
            <span className="label-micro text-ink-muted-aa block">Baseline Attempts</span>
            <span className="font-semibold text-ink-secondary">
              {evidence.baselineAttempts}
            </span>
          </div>
          <div>
            <span className="label-micro text-ink-muted-aa block">Variance</span>
            <span className="font-bold text-signal-text">{evidence.deltaPercent}%</span>
          </div>
        </div>
      );
    }

    if (evidence.type === 'consistency_decline') {
      return (
        <div className="mt-2.5 p-3 rounded-control bg-surface-2 border border-line text-[11px] font-mono grid grid-cols-3 gap-2">
          <div>
            <span className="label-micro text-ink-muted-aa block">Current Active</span>
            <span className="font-semibold text-ink">
              {evidence.currentActiveDays} days
            </span>
          </div>
          <div>
            <span className="label-micro text-ink-muted-aa block">Baseline Active</span>
            <span className="font-semibold text-ink-secondary">
              {evidence.baselineActiveDays} days
            </span>
          </div>
          <div>
            <span className="label-micro text-ink-muted-aa block">Difference</span>
            <span className="font-bold text-signal-text">{evidence.deltaDays} days</span>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-line">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="label-micro text-ink-muted-aa flex items-center gap-1.5">
              <span className="signal-dot" aria-hidden="true" />
              Observational Center
            </span>
            <span className="text-ink-muted-aa">/</span>
            <span className="text-xs font-mono text-ink-muted-aa">In-App Intelligence</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Performance Inbox
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted-aa leading-relaxed max-w-xl">
            In-product notification records for statistically significant performance
            deviations, study consistency alerts, and system notices.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            leftIcon={
              isProcessingMarkAll ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCheck className="w-4 h-4" />
              )
            }
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0 || isProcessingMarkAll}
          >
            Mark All Read
          </Button>
          <Link to={ROUTES.SETTINGS}>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Sliders className="w-4 h-4" />}
            >
              Preferences
            </Button>
          </Link>
        </div>
      </header>

      {/* Filter Tabs Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} size="sm" />

        <div className="flex items-center gap-2 text-xs text-ink-muted-aa">
          <span className="inline-flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-ink" />
            <span>Factual, non-evaluative observations</span>
          </span>
        </div>
      </div>

      {/* Main Notifications Stream */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-line">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-control bg-surface-2 border border-line text-ink">
              <Inbox className="w-4 h-4" />
            </div>
            <div>
              <CardTitle>Notification Stream</CardTitle>
              <CardDescription className="text-xs">
                Continuous monitoring for statistically significant variances
              </CardDescription>
            </div>
          </div>
          <Badge variant="outline" size="sm" className="font-mono">
            {unreadCount} Unread
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading && notifications.length === 0 ? (
            <div className="p-12 text-center text-xs text-ink-muted-aa flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-ink" />
              <span>Checking performance observations...</span>
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="p-10">
              <EmptyState
                icon={<Inbox className="w-6 h-6 stroke-[1.5]" />}
                title="No new performance observations"
                description="No notifications in inbox. QTracker continuously monitors your session history for statistically significant variances."
                compact={true}
                className="border-none bg-transparent my-0"
              />
            </div>
          ) : (
            <div className="divide-y divide-line">
              {filteredNotifications.map((notif) => {
                const parsed = parseNotificationBody(notif.body);
                const isUnread = !notif.readAt;

                return (
                  <div
                    key={notif.id}
                    className={cn(
                      'p-4 sm:p-5 transition-colors',
                      isUnread
                        ? 'bg-surface-2/60 hover:bg-surface-2'
                        : 'bg-transparent hover:bg-surface-2/30'
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {isUnread && (
                            <span className="signal-dot shrink-0" title="Unread" />
                          )}
                          <h3 className="text-sm font-semibold text-ink">
                            {notif.title}
                          </h3>
                          <Badge variant="outline" size="sm" className="text-[10px] py-0 capitalize">
                            {notif.type.replace(/_/g, ' ')}
                          </Badge>
                        </div>
                        <p className="text-xs text-ink-secondary leading-relaxed pt-0.5">
                          {parsed.displayText}
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <div className="text-[11px] text-ink-muted-aa flex items-center gap-1 font-mono">
                          <Calendar className="w-3 h-3" />
                          <span>
                            {notif.relatedDate || notif.createdAt.split('T')[0]}
                          </span>
                        </div>
                        {isUnread && (
                          <Button
                            variant="ghost"
                            size="sm"
                            leftIcon={<Check className="w-3.5 h-3.5" />}
                            onClick={() => handleMarkRead(notif.id)}
                            className="text-xs h-8 px-2.5 text-ink-muted-aa hover:text-ink"
                          >
                            Mark Read
                          </Button>
                        )}
                      </div>
                    </div>

                    {renderEvidenceSummary(parsed.evidence)}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Informational Guidance */}
      <Card>
        <CardContent className="p-4 flex items-start gap-3.5 text-xs text-ink-secondary leading-relaxed">
          <div className="p-2 rounded-control bg-signal/15 border border-signal/35 text-signal-text shrink-0">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <span className="font-semibold text-ink block">
              Autonomous Baseline Detection Thresholds
            </span>
            <p className="text-ink-muted-aa text-[11px] leading-relaxed">
              QTracker alerts only trigger upon statistically meaningful deviations:
              accuracy declines (≥8 percentage points across 3 sessions with ≥30 attempts),
              7-day study time declines (≥25% with ≥3 active baseline days), 7-day question
              volume declines (≥25%), and consistency drops (≥2 fewer active days).
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
