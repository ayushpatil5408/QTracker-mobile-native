/**
 * QTracker Alert Domain Types & Evidence Data Contracts
 * Source of Truth: QTracker Master PRD Section 11 & Phase 5 Specifications
 */

export type AlertType =
  | 'accuracy_decline'
  | 'study_time_decline'
  | 'question_volume_decline'
  | 'consistency_decline';

export type AlertSeverity = 'info';

export type AlertStatus = 'unread' | 'read' | 'dismissed';

export interface BaseAlertEvidence {
  fingerprint: string;
  type: AlertType;
  evaluatedAt: string; // ISO string
}

export interface AccuracyDeclineEvidence extends BaseAlertEvidence {
  type: 'accuracy_decline';
  currentValue: number; // e.g. 74.0 (%)
  baselineValue: number; // e.g. 84.0 (%)
  deltaPp: number; // e.g. -10.0 (percentage points)
  unit: 'percentage_points';
  currentAttempted: number; // >= 30
  baselineAttempted: number;
  currentCorrect: number;
  baselineCorrect: number;
  currentWindowSessionIds: string[];
  baselineWindowSessionIds: string[];
}

export interface StudyTimeDeclineEvidence extends BaseAlertEvidence {
  type: 'study_time_decline';
  currentMinutes: number; // e.g. 540 (9 hours)
  baselineMinutes: number; // e.g. 840 (14 hours)
  deltaPercent: number; // e.g. -35.7 (%)
  unit: 'percent';
  baselineActiveDays: number; // >= 3
  currentActiveDays: number;
  currentPeriod: { start: string; end: string };
  baselinePeriod: { start: string; end: string };
}

export interface QuestionVolumeDeclineEvidence extends BaseAlertEvidence {
  type: 'question_volume_decline';
  currentAttempts: number;
  baselineAttempts: number;
  deltaPercent: number; // e.g. -25.0 (%)
  unit: 'percent';
  currentPeriod: { start: string; end: string };
  baselinePeriod: { start: string; end: string };
}

export interface ConsistencyDeclineEvidence extends BaseAlertEvidence {
  type: 'consistency_decline';
  currentActiveDays: number;
  baselineActiveDays: number;
  deltaDays: number; // e.g. -2 or -3
  unit: 'days';
  currentPeriod: { start: string; end: string };
  baselinePeriod: { start: string; end: string };
}

export type AlertEvidence =
  | AccuracyDeclineEvidence
  | StudyTimeDeclineEvidence
  | QuestionVolumeDeclineEvidence
  | ConsistencyDeclineEvidence;

export interface AccuracyAlertCandidate {
  type: 'accuracy_decline';
  title: string;
  body: string;
  severity: AlertSeverity;
  relatedDate: string;
  evidence: AccuracyDeclineEvidence;
}

export interface StudyTimeAlertCandidate {
  type: 'study_time_decline';
  title: string;
  body: string;
  severity: AlertSeverity;
  relatedDate: string;
  evidence: StudyTimeDeclineEvidence;
}

export interface QuestionVolumeAlertCandidate {
  type: 'question_volume_decline';
  title: string;
  body: string;
  severity: AlertSeverity;
  relatedDate: string;
  evidence: QuestionVolumeDeclineEvidence;
}

export interface ConsistencyAlertCandidate {
  type: 'consistency_decline';
  title: string;
  body: string;
  severity: AlertSeverity;
  relatedDate: string;
  evidence: ConsistencyDeclineEvidence;
}

export type AlertCandidate =
  | AccuracyAlertCandidate
  | StudyTimeAlertCandidate
  | QuestionVolumeAlertCandidate
  | ConsistencyAlertCandidate;

export interface AlertEvaluationResult {
  evaluatedAt: string;
  candidates: AlertCandidate[];
  newAlerts: AlertCandidate[];
  deduplicatedCount: number;
}
