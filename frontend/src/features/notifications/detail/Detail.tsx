import { Fragment, useEffect, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { Text } from '@astryxdesign/core/Text';
import { api, ApiError, type NotificationDetail } from '../../../api';
import { channelLabel, formatTime, StatusBadge } from '../display';
import DetailActions from './DetailActions';
import DetailHistory from './DetailHistory';
import { RequestFeedback } from '../../../shared/RequestFeedback';

function NotificationDetails({ detail }: { detail: NotificationDetail }) {
  return (
    <Grid columns={{ minWidth: 290, max: 2 }} gap={4}>
      <Card padding={5}>
        <VStack gap={4}>
          <Heading level={2}>메시지</Heading>
          <VStack gap={1}>
            <Text type="supporting" color="secondary">제목</Text>
            <Text weight="bold">{detail.title}</Text>
          </VStack>
          <VStack gap={1}>
            <Text type="supporting" color="secondary">본문</Text>
            <Text as="p">{detail.content.split(/\r?\n/).map((line, index) => (
              <Fragment key={index}>{index > 0 && <br />}{line}</Fragment>
            ))}</Text>
          </VStack>
          <MetadataList>
            <MetadataListItem label="고객 ID">{detail.customerId}</MetadataListItem>
            <MetadataListItem label="수신자">{detail.recipientMasked}</MetadataListItem>
            <MetadataListItem label="채널">{channelLabel(detail.channel)}</MetadataListItem>
          </MetadataList>
        </VStack>
      </Card>
      <Card padding={5}>
        <VStack gap={4}>
          <Heading level={2}>발송 정보</Heading>
          <MetadataList>
            <MetadataListItem label="등록 시각">{formatTime(detail.createdAt)}</MetadataListItem>
            <MetadataListItem label="발송 예약">{detail.scheduledAt ? formatTime(detail.scheduledAt) : '즉시 발송'}</MetadataListItem>
            {detail.nextAttemptAt && <MetadataListItem label="다음 시도">{formatTime(detail.nextAttemptAt)}</MetadataListItem>}
            {detail.acceptedAt && <MetadataListItem label="공급자 접수">{formatTime(detail.acceptedAt)}</MetadataListItem>}
            {detail.completedAt && <MetadataListItem label="처리 종료">{formatTime(detail.completedAt)}</MetadataListItem>}
            <MetadataListItem label="최종 변경">{formatTime(detail.updatedAt)}</MetadataListItem>
            <MetadataListItem label="재시도 횟수">{detail.retryCount}회</MetadataListItem>
          </MetadataList>
          {detail.status === 'ACCEPTED' && <Text type="supporting" color="secondary">공급자가 발송 요청을 접수한 상태입니다.</Text>}
          {(detail.lastErrorCode || detail.errorSummary) && <Banner status="warning" title={detail.lastErrorCode || '최근 오류'}
            description={detail.errorSummary} />}
        </VStack>
      </Card>
    </Grid>
  );
}

function DetailPage({ id }: { id: string }) {
  const [detail, setDetail] = useState<NotificationDetail>();
  const [error, setError] = useState<unknown>();
  const [revision, setRevision] = useState(0);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [notice, setNotice] = useState<'success' | 'conflict'>();

  useEffect(() => {
    const controller = new AbortController();
    api.detail(id, controller.signal)
      .then(result => { if (!controller.signal.aborted) setDetail(result); })
      .catch(cause => { if (!controller.signal.aborted) setError(cause); });
    return () => controller.abort();
  }, [id, revision]);

  function refresh(conflict = false) {
    setNotice(conflict ? 'conflict' : undefined);
    setDetail(undefined);
    setError(undefined);
    setRevision(previous => previous + 1);
  }

  function applied(updated: NotificationDetail) {
    setDetail(updated);
    setNotice('success');
    setHistoryRevision(previous => previous + 1);
  }

  return (
    <VStack gap={5}>
      <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
        <VStack gap={1}>
          <HStack gap={3} vAlign="center" wrap="wrap">
            <Heading level={1}>알림 상세</Heading>
            {detail && <StatusBadge status={detail.status} />}
          </HStack>
          <Text type="supporting" color="secondary">알림 ID {id}</Text>
        </VStack>
        <HStack gap={2} wrap="wrap">
          <Button variant="secondary" label="목록으로" href="#/notifications" />
          {detail && <Button variant="secondary" label="새로고침" onClick={() => refresh()} />}
        </HStack>
      </HStack>
      {notice === 'conflict' && <Banner status="warning" title="조치 시점에 알림 상태가 변경되었습니다."
        description="서버에서 다시 조회한 상태와 이력을 확인한 뒤 필요한 조치를 선택하세요." />}
      {notice === 'success' && <Banner status="success" title="운영 조치가 반영되었습니다." />}
      {!detail && !error && <Text color="secondary">알림을 불러오는 중입니다.</Text>}
      {error ? (
        <VStack gap={3}>
          <RequestFeedback error={error} title={error instanceof ApiError && error.status === 404
            ? '알림을 찾을 수 없습니다.' : '알림 상세를 조회하지 못했습니다.'} />
          <Button variant="secondary" label="상세 다시 조회" onClick={() => refresh()} />
        </VStack>
      ) : null}
      {detail && (
        <>
          <NotificationDetails detail={detail} />
          <DetailActions key={detail.version + '-' + historyRevision} detail={detail} onConflict={() => refresh(true)} onSuccess={applied} />
          <DetailHistory id={id} revision={historyRevision} />
        </>
      )}
    </VStack>
  );
}

export default function Detail({ id }: { id: string }) {
  return <DetailPage key={id} id={id} />;
}
