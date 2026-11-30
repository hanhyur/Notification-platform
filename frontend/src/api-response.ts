import { CHANNELS, NOTIFICATION_STATUSES } from './types.ts';
import type {
  Dashboard, DeliveryAttempt, NotificationDetail, NotificationSummary, OperatorAction, OperatorSession, Page,
} from './types.ts';

type Check<T> = (value: unknown) => value is T;
type Fields<T> = { [K in keyof T]-?: Check<T[K]> };

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

const text = (value: unknown): value is string => typeof value === 'string';
const timestampShape = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

function instant(value: unknown): value is string {
  if (!text(value) || !timestampShape.test(value) || !Number.isFinite(Date.parse(value))) return false;
  const date = value.slice(0, 10);
  return new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) === date;
}

const integer = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const flag = (value: unknown): value is boolean => typeof value === 'boolean';
const nullable = <T>(check: Check<T>): Check<T | null> => (value): value is T | null => value === null || check(value);
const values = <T>(check: Check<T>): Check<T[]> => (value): value is T[] => Array.isArray(value) && value.every(check);
const oneOf = <const T extends readonly string[]>(options: T): Check<T[number]> =>
  (value): value is T[number] => text(value) && options.includes(value);

function object<T>(fields: Fields<T>): Check<T> {
  const entries = Object.entries<Check<unknown>>(fields);
  return (value): value is T => isRecord(value) && entries.every(([key, check]) => check(value[key]));
}

const optionalText = nullable(text);
const optionalInstant = nullable(instant);
const status = oneOf(NOTIFICATION_STATUSES);
const allowed = oneOf(['RETRY', 'RESOLVE_UNKNOWN']);

export const sessionResponse = object<OperatorSession>({ operatorId: text, displayName: text, roles: values(text) });
export const csrfResponse = object<{ token: string; headerName: string }>({
  token: (value): value is string => text(value) && value.length > 0,
  headerName: (value): value is string => text(value) && /^X-[A-Za-z0-9-]+$/i.test(value),
});
export const dashboardResponse = object<Dashboard>({
  window: object({ from: instant, to: instant }),
  countsByStatus: (value): value is Dashboard['countsByStatus'] =>
    isRecord(value) && NOTIFICATION_STATUSES.every(key => integer(value[key])),
  totalCreated: integer, pendingCount: integer, oldestDueLagSeconds: integer, generatedAt: instant,
});

const summaryFields: Fields<NotificationSummary> = {
  notificationId: text, customerId: text, channel: oneOf(CHANNELS), recipientMasked: text, status,
  createdAt: instant, updatedAt: instant, scheduledAt: optionalInstant, nextAttemptAt: optionalInstant,
  acceptedAt: optionalInstant, completedAt: optionalInstant, allowedActions: values(allowed),
};
export const summaryResponse = object<NotificationSummary>(summaryFields);
export const detailResponse = object<NotificationDetail>({
  ...summaryFields, title: text, content: text, currentDispatchId: text,
  generation: integer, retryCount: integer, version: integer, lastErrorCode: optionalText, errorSummary: optionalText,
});
export const attemptResponse = object<DeliveryAttempt>({
  attemptId: text, notificationId: text, dispatchId: text, attemptNo: integer,
  status: oneOf(['STARTED', 'ACCEPTED', 'REJECTED', 'UNKNOWN']),
  failureCategory: nullable(oneOf(['TRANSIENT_CONFIRMED_NOT_ACCEPTED', 'PERMANENT_CONFIRMED_NOT_ACCEPTED', 'AMBIGUOUS'])),
  startedAt: instant, finishedAt: optionalInstant, providerReference: optionalText, errorCode: optionalText, errorSummary: optionalText,
});
export const actionResponse = object<OperatorAction>({
  id: text, operatorId: text, action: allowed, reason: optionalText, evidence: optionalText,
  resolution: nullable(oneOf(['ACCEPTED', 'NOT_SENT'])), previousStatus: status, resultingStatus: status,
  generation: integer, createdAt: instant,
});
export const page = <T>(item: Check<T>) => object<Page<T>>({ items: values(item), nextCursor: optionalText, hasNext: flag });
