import {useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {Table, proportional, type TableColumn} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import type {NotificationSummary} from './api';
import {channelLabel, formatTime, StatusBadge} from './display';

type Result<T> = {kind: 'loading'} | {kind: 'success'; data: T} | {kind: 'error'; error: unknown};

export function useQueryResult<T>(load: (signal: AbortSignal) => Promise<T>): Result<T> {
  const [result, setResult] = useState<{load: typeof load; outcome: Result<T>}>();
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      data => { if (!controller.signal.aborted) setResult({load, outcome: {kind: 'success', data}}); },
      error => { if (!controller.signal.aborted) setResult({load, outcome: {kind: 'error', error}}); },
    );
    return () => controller.abort();
  }, [load]);
  return result?.load === load ? result.outcome : {kind: 'loading'};
}

type Row = Pick<NotificationSummary, 'notificationId' | 'customerId' | 'channel' | 'recipientMasked' | 'status' | 'createdAt'>;

const columns: TableColumn<Row>[] = [
  {
    key: 'customerId', header: '고객 · 알림 ID', width: proportional(1.3, {minWidth: 135}),
    renderCell: row => (
      <VStack gap={1}>
        <Link href={'#/notifications/' + row.notificationId} tooltip={row.notificationId} weight="semibold">{row.customerId}</Link>
        <Text type="supporting">{row.notificationId.slice(0, 8)}</Text>
      </VStack>
    ),
  },
  {
    key: 'channel', header: '채널 · 수신자', width: proportional(1.2, {minWidth: 120}),
    renderCell: row => (
      <VStack gap={1}>
        <Text weight="medium">{channelLabel(row.channel)}</Text>
        <Text type="supporting">{row.recipientMasked}</Text>
      </VStack>
    ),
  },
  {
    key: 'status', header: '상태', width: proportional(0.8, {minWidth: 100}),
    renderCell: row => <StatusBadge status={row.status} />,
  },
  {
    key: 'createdAt', header: '등록 시각', width: proportional(1, {minWidth: 130}),
    renderCell: row => <time dateTime={row.createdAt}>{formatTime(row.createdAt)}</time>,
  },
];

export function NotificationResults({items, emptyMessage}: {items: NotificationSummary[]; emptyMessage: string}) {
  if (!items.length) {
    return (
      <VStack gap={2} padding={6} align="center">
        <Text weight="semibold">알림이 없습니다</Text>
        <Text type="supporting" justify="center">{emptyMessage}</Text>
      </VStack>
    );
  }
  return <Table<Row> columns={columns} data={items} idKey="notificationId" dividers="rows" density="balanced" hasHover />;
}
