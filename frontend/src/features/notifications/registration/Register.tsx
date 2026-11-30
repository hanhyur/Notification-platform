import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { DateTimeInput, type ISODateTimeString } from '@astryxdesign/core/DateTimeInput';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { api, ApiError, CHANNELS, createCommandKey, type Channel, type CreateNotification } from '../../../api';
import { channelLabel } from '../display';
import { RequestFeedback, fieldStatus } from '../../../shared/RequestFeedback';
import { codePointLength, CUSTOMER_ID_MAX_LENGTH } from '../../../shared/text-validation';

const recipients = {
  EMAIL: { label: '수신 이메일', type: 'email', description: '알림을 받을 이메일 주소를 입력하세요.' },
  SMS: { label: '수신 전화번호', type: 'tel', description: '+와 국가 번호를 포함해 공백 없이 입력하세요.' },
  KAKAOTALK: { label: '카카오톡 수신 식별자', type: 'text', description: '수신자를 식별하는 값을 100자 이내로 입력하세요.' },
} as const;

function textError(value: string, max: number) {
  if (!value.trim()) return '필수 입력 항목입니다.';
  if (codePointLength(value) > max) return `${max}자 이내로 입력하세요.`;
}

function validate(body: CreateNotification, scheduled: boolean, replay: boolean) {
  const { channel, recipient } = body;
  const errors: Record<string, string | undefined> = {
    customerId: textError(body.customerId, CUSTOMER_ID_MAX_LENGTH),
    recipient: textError(recipient, channel === 'KAKAOTALK' ? 100 : 320),
    title: textError(body.title, 100),
    content: textError(body.content, 2000),
  };
  if (!errors.recipient && channel === 'EMAIL' && !/^[^\s@]+@[^\s@]+$/.test(recipient)) {
    errors.recipient = '이메일 주소 형식을 확인하세요.';
  }
  if (!errors.recipient && channel === 'SMS' && !/^\+[1-9][0-9]{7,14}$/.test(recipient)) {
    errors.recipient = '+ 뒤에 국가 번호를 포함해 숫자 8~15자리를 입력하세요.';
  }
  if (scheduled && !replay) {
    const remaining = body.scheduledAt ? Date.parse(body.scheduledAt) - Date.now() : NaN;
    if (!Number.isFinite(remaining) || remaining <= 0 || remaining > 30 * 24 * 60 * 60 * 1000) {
      errors.scheduledAt = '현재보다 늦고 30일 이내인 서울 시각을 선택하세요.';
    }
  }
  return errors;
}

export default function Register() {
  const [customerId, setCustomerId] = useState('');
  const [channel, setChannel] = useState<Channel>('EMAIL');
  const [recipient, setRecipient] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [scheduled, setScheduled] = useState(false);
  const [wallTime, setWallTime] = useState<ISODateTimeString>();
  const [fields, setFields] = useState<Record<string, string | undefined>>({});
  const [error, setError] = useState<unknown>();
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(false);
  const commandKey = useRef(createCommandKey());
  const uncertain = useRef<string | null>(null);
  const address = recipients[channel];

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    const instant = scheduled && wallTime ? new Date(wallTime + '+09:00') : undefined;
    const body: CreateNotification = {
      customerId, channel, recipient, title, content,
      scheduledAt: instant && Number.isFinite(instant.getTime()) ? instant.toISOString() : null,
    };
    const encoded = JSON.stringify(body);
    const replay = uncertain.current === encoded;
    const problems = validate(body, scheduled, replay);
    setError(undefined);
    setFields(problems);
    if (Object.values(problems).some(Boolean)) return;
    busy.current = true;
    setPending(true);
    try {
      const result = await api.create(body, commandKey.current.for(body));
      if (mounted.current) window.location.hash = '#/notifications/' + result.notificationId;
    } catch (cause) {
      if (!mounted.current) return;
      const problem = cause instanceof ApiError ? cause : undefined;
      if (!replay) {
        uncertain.current = !problem || !problem.status || problem.status >= 500 || problem.code === 'UNEXPECTED_RESPONSE'
          ? encoded : null;
      }
      setError(cause);
      setFields(Object.fromEntries(Object.entries(problem?.fieldErrors ?? {}).map(([name, messages]) => [name, messages.join(' ')])));
    } finally {
      busy.current = false;
      if (mounted.current) setPending(false);
    }
  }

  function selectChannel(value: string) {
    const choice = CHANNELS.find(option => option === value);
    if (choice && choice !== channel) {
      setChannel(choice);
      setRecipient('');
      setFields(previous => ({ ...previous, recipient: undefined }));
    }
  }

  return (
    <VStack gap={5}>
      <VStack gap={1}>
        <Heading level={1}>알림 등록</Heading>
        <Text color="secondary">수신자와 메시지를 입력하고 발송할 시각을 선택하세요.</Text>
      </VStack>
      <form noValidate autoComplete="off" onSubmit={submit}>
        <VStack gap={4}>
          <Card padding={5}>
            <VStack gap={4}>
              <Heading level={2}>수신 정보</Heading>
              <VStack gap={2}>
                <Text weight="bold">발송 채널</Text>
                <SegmentedControl label="발송 채널" value={channel} onChange={selectChannel} isDisabled={pending}>
                  {CHANNELS.map(value => <SegmentedControlItem key={value} value={value} label={channelLabel(value)} />)}
                </SegmentedControl>
              </VStack>
              <Grid columns={{ minWidth: 245, max: 2 }} gap={4}>
                <TextInput label="고객 ID" value={customerId} onChange={setCustomerId} isRequired isDisabled={pending}
                  description="알림이 속한 고객의 식별자를 입력하세요." status={fieldStatus(fields.customerId)} />
                <TextInput label={address.label} type={address.type} value={recipient} onChange={setRecipient}
                  autoComplete="off" isRequired isDisabled={pending} description={address.description} status={fieldStatus(fields.recipient)} />
              </Grid>
            </VStack>
          </Card>
          <Card padding={5}>
            <VStack gap={4}>
              <Heading level={2}>메시지</Heading>
              <TextInput label="제목" value={title} onChange={setTitle} isRequired isDisabled={pending}
                description="100자 이내" status={fieldStatus(fields.title)} />
              <TextArea label="본문" value={content} onChange={setContent} isRequired isDisabled={pending}
                description="2,000자 이내" rows={5} status={fieldStatus(fields.content)} />
            </VStack>
          </Card>
          <Card padding={5}>
            <VStack gap={4}>
              <Heading level={2}>발송 시각</Heading>
              <SegmentedControl label="발송 방식" value={scheduled ? 'later' : 'now'}
                onChange={value => setScheduled(value === 'later')} isDisabled={pending}>
                <SegmentedControlItem value="now" label="즉시 발송" />
                <SegmentedControlItem value="later" label="예약 발송" />
              </SegmentedControl>
              {scheduled
                ? <DateTimeInput label="예약 시각" description="서울 시간 기준, 현재부터 30일 이내" isRequired
                    value={wallTime} onChange={setWallTime}
                    hourFormat="24h" isDisabled={pending} status={fieldStatus(fields.scheduledAt)} />
                : <Text color="secondary" type="supporting">등록하면 발송 대기열에 추가됩니다.</Text>}
            </VStack>
          </Card>
          {Object.values(fields).some(Boolean) && !error
            ? <Banner status="error" title="표시된 입력 항목을 확인하세요." /> : null}
          {error ? <RequestFeedback error={error} title={uncertain.current
            ? '등록 결과를 확인할 수 없습니다. 같은 내용으로 다시 시도하세요.' : '알림을 등록하지 못했습니다.'} /> : null}
          <HStack gap={2} hAlign="end" wrap="wrap">
            <Button variant="secondary" label="목록으로" href="#/notifications" isDisabled={pending} />
            <Button variant="primary" type="submit" label="알림 등록" isLoading={pending} />
          </HStack>
        </VStack>
      </form>
    </VStack>
  );
}
