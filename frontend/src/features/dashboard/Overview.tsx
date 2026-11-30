import {useCallback, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Grid} from '@astryxdesign/core/Grid';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Selector} from '@astryxdesign/core/Selector';
import {Heading, Text} from '@astryxdesign/core/Text';
import {ArrowUpRight, CheckCheck, Clock3, Inbox, ListPlus, RefreshCw, Timer, type LucideIcon} from 'lucide-react';
import {api, NOTIFICATION_STATUSES, type Dashboard, type NotificationStatus} from '../../api';
import {formatTime, statusLabel} from '../notifications/display';
import {NotificationResults} from '../notifications/NotificationResults';
import {useQueryResult} from '../../shared/useQueryResult';
import {RequestFeedback} from '../../shared/RequestFeedback';

const periods = [{value: '1', label: '최근 24시간'}, {value: '7', label: '최근 7일'}, {value: '30', label: '최근 30일'}];
const count = new Intl.NumberFormat('ko-KR');
function periodWindow(days: number, serverTime: string): Dashboard['window'] {
  const end = Date.parse(serverTime);
  return {from: new Date(end - days * 86_400_000).toISOString(), to: new Date(end).toISOString()};
}

function lag(seconds: number) {
  if (seconds < 60) return `${seconds}초`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}분 ${seconds % 60}초`;
  return `${count.format(Math.floor(seconds / 3600))}시간 ${Math.floor(seconds % 3600 / 60)}분`;
}

function historyLink(range: Dashboard['window'], status?: NotificationStatus) {
  const params = new URLSearchParams(range);
  if (status) params.set('status', status);
  return '#/notifications?' + params.toString();
}

function Metric({label, value, detail, icon: Icon}: {label: string; value: string; detail: string; icon: LucideIcon}) {
  return (
    <Card>
      <VStack gap={3}>
        <HStack hAlign="between" vAlign="center" gap={2}>
          <Text type="label" weight="semibold">{label}</Text>
          <Text color="accent"><Icon size={18} aria-hidden="true" /></Text>
        </HStack>
        <Text type="display-3" weight="semibold" hasTabularNumbers>{value}</Text>
        <Text type="supporting">{detail}</Text>
      </VStack>
    </Card>
  );
}

function DashboardMetrics({data}: {data: Dashboard}) {
  return (
    <>
      <Grid columns={{minWidth: 172, max: 4, repeat: 'fit'}} gap={4}>
        <Metric label="신규 알림" value={count.format(data.totalCreated)} detail="조회 기간에 등록된 알림" icon={ListPlus} />
        <Metric label="공급자 접수" value={count.format(data.countsByStatus.ACCEPTED)} detail="기간 내 등록분 중 공급자가 접수" icon={CheckCheck} />
        <Metric label="처리 대기" value={count.format(data.pendingCount)} detail="전체 발송 대기 · 발송 중 · 재시도 대기" icon={Inbox} />
        <Metric label="최장 대기" value={lag(data.oldestDueLagSeconds)} detail="전체 처리 대기 중 가장 오래 지연된 시간" icon={Timer} />
      </Grid>
      <Card>
        <VStack gap={5}>
          <VStack gap={1}>
            <Heading level={2}>상태별 분포</Heading>
            <Text type="supporting">{formatTime(data.window.from)} – {formatTime(data.window.to)} 등록 기준</Text>
          </VStack>
          <Grid columns={{minWidth: 175, max: 4, repeat: 'fit'}} gap={5}>
            {NOTIFICATION_STATUSES.map(status => {
              const label = statusLabel(status);
              const value = data.countsByStatus[status];
              return (
                <VStack key={status} gap={2}>
                  <HStack hAlign="between" vAlign="center" gap={2}>
                    <Link href={historyLink(data.window, status)} size="sm">{label}</Link>
                    <Text type="label" hasTabularNumbers>{count.format(value)}건</Text>
                  </HStack>
                  <ProgressBar value={value} max={Math.max(1, data.totalCreated)}
                    label={label + ' 비율'} isLabelHidden
                    variant={status === 'ACCEPTED' ? 'success' : status === 'FAILED' ? 'error' : status === 'UNKNOWN' ? 'warning' : 'accent'}
                  />
                </VStack>
              );
            })}
          </Grid>
        </VStack>
      </Card>
    </>
  );
}

function RecentNotifications({range}: {range: Dashboard['window']}) {
  const [attempt, setAttempt] = useState(0);
  const recent = useQueryResult(useCallback(
    (signal: AbortSignal) => api.notifications({...range, size: 5}, signal), [range, attempt],
  ));

  return (
    <Card>
      <VStack gap={4}>
        <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
          <Heading level={2}>최근 등록 알림</Heading>
          <Button label="목록 보기" size="sm" href={historyLink(range)} icon={<ArrowUpRight size={15} aria-hidden="true" />} />
        </HStack>
        {recent.kind === 'loading' && <Text as="p" color="secondary">최근 알림을 불러오는 중입니다…</Text>}
        {recent.kind === 'error' && <RequestFeedback error={recent.error} title="최근 알림을 불러오지 못했습니다" onRetry={() => setAttempt(value => value + 1)} />}
        {recent.kind === 'success' && <NotificationResults items={recent.data.items} emptyMessage="조회 기간에 등록된 알림이 없습니다." />}
      </VStack>
    </Card>
  );
}

export default function Overview() {
  const [period, setPeriod] = useState({days: '7'});
  const dashboard = useQueryResult(useCallback(async (signal: AbortSignal) => {
    const current = await api.dashboard({}, signal);
    if (period.days === '7') return current;
    return api.dashboard(periodWindow(Number(period.days), current.window.to), signal);
  }, [period]));
  const refresh = () => setPeriod({days: period.days});

  return (
    <VStack gap={6}>
      <HStack hAlign="between" vAlign="center" gap={4} wrap="wrap">
        <VStack gap={1}>
          <Heading level={1}>운영 대시보드</Heading>
          <Text type="supporting">알림 접수 현황과 발송 상태를 확인하세요.</Text>
        </VStack>
        <HStack gap={2} vAlign="center">
          <Selector label="대시보드 조회 기간" isLabelHidden options={periods} value={period.days} onChange={days => setPeriod({days})} />
          <Button label="새로고침" icon={<RefreshCw size={16} aria-hidden="true" />} onClick={refresh} />
        </HStack>
      </HStack>
      {dashboard.kind === 'loading' && <Text as="p" color="secondary">집계를 불러오는 중입니다…</Text>}
      {dashboard.kind === 'error' && <RequestFeedback error={dashboard.error} title="집계를 불러오지 못했습니다" onRetry={refresh} />}
      {dashboard.kind === 'success' && (
        <>
          <DashboardMetrics data={dashboard.data} />
          <RecentNotifications range={dashboard.data.window} />
          <HStack gap={2} vAlign="center">
            <Clock3 size={14} aria-hidden="true" />
            <Text type="supporting">집계 시각 {formatTime(dashboard.data.generatedAt)} · 한국 시간</Text>
          </HStack>
        </>
      )}
    </VStack>
  );
}
