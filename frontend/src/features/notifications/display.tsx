import type { Channel, NotificationStatus } from '../../contracts/types';

const channels: Record<Channel, string> = { EMAIL: '이메일', SMS: '문자', KAKAOTALK: '카카오톡' };
const statuses: Record<NotificationStatus, string> = {
  SCHEDULED: '예약 대기', QUEUED: '발송 대기', SENDING: '발송 중', ACCEPTED: '공급자 접수',
  RETRY_WAIT: '재시도 대기', FAILED: '발송 실패', UNKNOWN: '결과 불명',
};
const clock = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export const statusLabel = (status: NotificationStatus) => statuses[status];
export const channelLabel = (channel: Channel) => channels[channel];
export const formatTime = (value: string | null | undefined) => value ? clock.format(new Date(value)) : '—';

export function StatusBadge({ status }: { status: NotificationStatus }) {
  return <strong className="status-pill" data-state={status}>{statusLabel(status)}</strong>;
}
