export const CHANNELS = ['EMAIL', 'SMS', 'KAKAOTALK'] as const;
export type Channel = typeof CHANNELS[number];

export const NOTIFICATION_STATUSES = ['SCHEDULED', 'QUEUED', 'SENDING', 'ACCEPTED', 'RETRY_WAIT', 'FAILED', 'UNKNOWN'] as const;
export type NotificationStatus = typeof NOTIFICATION_STATUSES[number];
export type AllowedAction = 'RETRY' | 'RESOLVE_UNKNOWN';
export type Resolution = 'ACCEPTED' | 'NOT_SENT';

export interface OperatorSession {
  operatorId: string;
  displayName: string;
  roles: string[];
}

export interface Dashboard {
  window: { from: string; to: string };
  countsByStatus: Record<NotificationStatus, number>;
  totalCreated: number;
  pendingCount: number;
  oldestDueLagSeconds: number;
  generatedAt: string;
}

export interface NotificationSummary {
  notificationId: string;
  customerId: string;
  channel: Channel;
  recipientMasked: string;
  status: NotificationStatus;
  createdAt: string;
  updatedAt: string;
  scheduledAt: string | null;
  nextAttemptAt: string | null;
  acceptedAt: string | null;
  completedAt: string | null;
  allowedActions: AllowedAction[];
}

export interface NotificationDetail extends NotificationSummary {
  title: string;
  content: string;
  currentDispatchId: string;
  generation: number;
  retryCount: number;
  version: number;
  lastErrorCode: string | null;
  errorSummary: string | null;
}

export interface DeliveryAttempt {
  attemptId: string;
  notificationId: string;
  dispatchId: string;
  attemptNo: number;
  status: 'STARTED' | 'ACCEPTED' | 'REJECTED' | 'UNKNOWN';
  failureCategory: 'TRANSIENT_CONFIRMED_NOT_ACCEPTED' | 'PERMANENT_CONFIRMED_NOT_ACCEPTED' | 'AMBIGUOUS' | null;
  startedAt: string;
  finishedAt: string | null;
  providerReference: string | null;
  errorCode: string | null;
  errorSummary: string | null;
}

export interface OperatorAction {
  id: string;
  operatorId: string;
  action: AllowedAction;
  reason: string | null;
  evidence: string | null;
  resolution: Resolution | null;
  previousStatus: NotificationStatus;
  resultingStatus: NotificationStatus;
  generation: number;
  createdAt: string;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
  hasNext: boolean;
}

export interface PageParams {
  cursor?: string | null;
  size?: number;
}

export interface TimeRange {
  from?: string;
  to?: string;
}

export interface NotificationFilters extends PageParams, TimeRange {
  view?: 'HISTORY' | 'OPEN';
  customerId?: string;
  channel?: Channel;
  status?: NotificationStatus[];
}

export interface CreateNotification {
  customerId: string;
  channel: Channel;
  recipient: string;
  title: string;
  content: string;
  scheduledAt?: string | null;
}

export interface RetryNotification {
  expectedVersion: number;
  reason: string;
}

export interface ResolveNotification {
  expectedVersion: number;
  resolution: Resolution;
  evidence: string;
}
