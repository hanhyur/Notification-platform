import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Text } from '@astryxdesign/core/Text';
import { api, type DeliveryAttempt, type OperatorAction, type Page, type PageParams } from '../../../api';
import { formatTime, statusLabel } from '../display';
import { RequestFeedback } from '../../../shared/RequestFeedback';

const attemptStatus = { STARTED: '시도 시작', ACCEPTED: '공급자 접수', REJECTED: '접수 거절', UNKNOWN: '결과 불명' };
const failureCategory = {
  TRANSIENT_CONFIRMED_NOT_ACCEPTED: '일시적 미접수',
  PERMANENT_CONFIRMED_NOT_ACCEPTED: '영구 미접수',
  AMBIGUOUS: '접수 여부 불명',
};
const resolutionLabel = { ACCEPTED: '공급자 접수 확인', NOT_SENT: '미발송 확인' };

function Attempt({ item }: { item: DeliveryAttempt }) {
  return (
    <VStack gap={1}>
      <HStack gap={2} wrap="wrap" hAlign="between" vAlign="center">
        <Text weight="bold">{item.attemptNo}번째 시도 · {attemptStatus[item.status]}</Text>
        <Text type="supporting" color="secondary">{formatTime(item.startedAt)}</Text>
      </HStack>
      {item.finishedAt && <Text type="supporting">종료 시각 {formatTime(item.finishedAt)}</Text>}
      {item.providerReference && <Text type="supporting">공급자 참조 번호 {item.providerReference}</Text>}
      {item.failureCategory && <Text type="supporting">{failureCategory[item.failureCategory]}</Text>}
      {item.errorCode && <Text type="supporting">오류 코드 {item.errorCode}</Text>}
      {item.errorSummary && <Text>{item.errorSummary}</Text>}
    </VStack>
  );
}

function Action({ item }: { item: OperatorAction }) {
  return (
    <VStack gap={1}>
      <HStack gap={2} wrap="wrap" hAlign="between" vAlign="center">
        <Text weight="bold">{item.action === 'RETRY' ? '재시도 요청' : '결과 정리'} · {item.operatorId}</Text>
        <Text type="supporting" color="secondary">{formatTime(item.createdAt)}</Text>
      </HStack>
      <Text type="supporting">{statusLabel(item.previousStatus)} → {statusLabel(item.resultingStatus)}</Text>
      {item.resolution && <Text type="supporting">{resolutionLabel[item.resolution]}</Text>}
      {item.reason && <Text>{item.reason}</Text>}
      {item.evidence && <Text>{item.evidence}</Text>}
    </VStack>
  );
}

interface HistoryProps<T> {
  id: string;
  name: string;
  load: (id: string, params: PageParams, signal: AbortSignal) => Promise<Page<T>>;
  render: (item: T) => ReactNode;
  keyOf: (item: T) => string;
}

function History<T>({ id, name, load, render, keyOf }: HistoryProps<T>) {
  const [items, setItems] = useState<T[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState<unknown>();
  const [request, setRequest] = useState<{ cursor?: string }>({});
  const locked = useRef(true);

  useEffect(() => {
    const controller = new AbortController();
    locked.current = true;
    setPending(true);
    setError(undefined);
    load(id, { cursor: request.cursor, size: 20 }, controller.signal)
      .then(page => {
        if (controller.signal.aborted) return;
        setItems(previous => request.cursor ? [...previous, ...page.items] : page.items);
        setNext(page.nextCursor);
      })
      .catch(cause => { if (!controller.signal.aborted) setError(cause); })
      .finally(() => {
        if (!controller.signal.aborted) {
          locked.current = false;
          setPending(false);
        }
      });
    return () => controller.abort();
  }, [id, request, load]);

  function requestPage(cursor?: string) {
    if (locked.current) return;
    locked.current = true;
    setRequest({ cursor });
  }

  return (
    <VStack gap={3}>
      {items.map((item, index) => (
        <VStack key={keyOf(item)} gap={3}>
          {index > 0 && <Divider />}
          {render(item)}
        </VStack>
      ))}
      {pending && <Text type="supporting" color="secondary">{name}을 불러오는 중입니다.</Text>}
      {error ? (
        <VStack gap={2}>
          <RequestFeedback error={error} title={`${name}을 불러오지 못했습니다.`} />
          <Button variant="secondary" label="이력 다시 조회" onClick={() => requestPage(request.cursor)} />
        </VStack>
      ) : null}
      {!pending && !error && !items.length && <Text color="secondary">아직 {name}이 없습니다.</Text>}
      {!pending && !error && next && <Button variant="secondary" label={`${name} 더 보기`} onClick={() => requestPage(next)} />}
    </VStack>
  );
}

export default function DetailHistory({ id, revision }: { id: string; revision: number }) {
  const [tab, setTab] = useState('attempts');
  return (
    <Card padding={5}>
      <VStack gap={4}>
        <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
          <Heading level={2}>처리 이력</Heading>
          <SegmentedControl label="이력 종류" value={tab} onChange={setTab}>
            <SegmentedControlItem value="attempts" label="발송 시도" />
            <SegmentedControlItem value="actions" label="운영 조치" />
          </SegmentedControl>
        </HStack>
        {tab === 'attempts'
          ? <History key={id + revision + tab} id={id} name="발송 시도 기록" load={api.attempts}
              keyOf={item => item.attemptId} render={item => <Attempt item={item} />} />
          : <History key={id + revision + tab} id={id} name="운영 조치 기록" load={api.actions}
              keyOf={item => item.id} render={item => <Action item={item} />} />}
      </VStack>
    </Card>
  );
}
