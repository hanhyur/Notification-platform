import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Text } from '@astryxdesign/core/Text';
import { api, ApiError, createCommandKey, type AllowedAction, type NotificationDetail, type Resolution } from '../../../api';
import { fieldStatus, RequestFeedback } from '../../../shared/RequestFeedback';

const actionLabel = { RETRY: '재시도 요청', RESOLVE_UNKNOWN: '결과 정리' };
const resolutions = [
  { value: 'ACCEPTED', label: '공급자 접수 확인' },
  { value: 'NOT_SENT', label: '미발송 확인' },
];

interface Props {
  detail: NotificationDetail;
  onSuccess: (updated: NotificationDetail) => void;
  onConflict: () => void;
}

export default function DetailActions({ detail, onSuccess, onConflict }: Props) {
  const [action, setAction] = useState<AllowedAction>();
  const [note, setNote] = useState('');
  const [resolution, setResolution] = useState<Resolution>();
  const [fields, setFields] = useState<Record<string, string | undefined>>({});
  const [error, setError] = useState<unknown>();
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(false);
  const commandKey = useRef(createCommandKey());
  const retry = action === 'RETRY';
  const minLength = retry ? 10 : 20;
  const maxLength = retry ? 500 : 1000;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current || !action || !detail.allowedActions.includes(action)) return;
    setError(undefined);
    const length = Array.from(note.trim()).length;
    const problems = {
      note: length < minLength || length > maxLength ? `${minLength}~${maxLength}자로 입력하세요.` : undefined,
      resolution: !retry && !resolution ? '확인한 결과를 선택하세요.' : undefined,
    };
    setFields(problems);
    if (problems.note || problems.resolution) return;
    busy.current = true;
    setPending(true);
    const id = detail.notificationId;
    const expectedVersion = detail.version;
    try {
      let updated: NotificationDetail;
      if (action === 'RETRY') {
        const body = { expectedVersion, reason: note.trim() };
        updated = await api.retry(id, body, commandKey.current.for({ id, action, ...body }));
      } else {
        if (!resolution) return;
        const body = { expectedVersion, resolution, evidence: note.trim() };
        updated = await api.resolve(id, body, commandKey.current.for({ id, action, ...body }));
      }
      if (mounted.current) {
        commandKey.current.reset();
        onSuccess(updated);
      }
    } catch (cause) {
      if (!mounted.current) return;
      const problem = cause instanceof ApiError ? cause : undefined;
      if (problem?.status === 409) {
        onConflict();
      } else {
        setFields({
          note: (problem?.fieldErrors[retry ? 'reason' : 'evidence'] ?? []).join(' '),
          resolution: problem?.fieldErrors.resolution?.join(' '),
        });
        setError(cause);
      }
    } finally {
      busy.current = false;
      if (mounted.current) setPending(false);
    }
  }

  return (
    <Card padding={5}>
      <VStack gap={3}>
        <Heading level={2}>운영 조치</Heading>
        {!detail.allowedActions.length && <Text color="secondary">현재 상태에서 가능한 운영 조치가 없습니다.</Text>}
        {!action && detail.allowedActions.map(available => (
          <Button key={available} label={actionLabel[available]} variant="secondary" onClick={() => setAction(available)} />
        ))}
        {action && (
          <form noValidate autoComplete="off" onSubmit={submit}>
            <VStack gap={3}>
              {retry
                ? <Text color="secondary">요청을 제출하면 이 알림이 다시 발송 대기열에 들어갑니다.</Text>
                : <Banner status="info" title="공급자 기록에서 접수 여부를 확인하세요."
                    description="미발송으로 정리하면 실패 상태로 바뀝니다. 다시 보내려면 별도로 재시도를 요청하세요." />}
              {!retry && <Selector label="확인 결과" placeholder="확인 결과 선택" options={resolutions} value={resolution}
                onChange={value => { if (value === 'ACCEPTED' || value === 'NOT_SENT') setResolution(value); }}
                isRequired isDisabled={pending} status={fieldStatus(fields.resolution)} />}
              <TextArea label={retry ? '재시도 사유' : '확인 근거'} value={note} onChange={setNote}
                description={`${minLength}~${maxLength.toLocaleString('ko-KR')}자. 수신 주소, 알림 본문과 인증 정보는 기록에서 제외하세요.`}
                isRequired isDisabled={pending} status={fieldStatus(fields.note)} />
              {error ? <RequestFeedback error={error} title="운영 조치 결과를 확인하지 못했습니다." /> : null}
              <HStack gap={2} hAlign="end" wrap="wrap">
                <Button variant="secondary" label="닫기" isDisabled={pending} onClick={() => {
                  setAction(undefined); setError(undefined); setFields({});
                }} />
                <Button type="submit" variant="primary" label={retry ? '재시도 요청하기' : '확인 결과 저장'} isLoading={pending} />
              </HStack>
            </VStack>
          </form>
        )}
      </VStack>
    </Card>
  );
}
