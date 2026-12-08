import {useCallback, useState, type ComponentProps, type FormEvent} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {DateInput} from '@astryxdesign/core/DateInput';
import {Grid} from '@astryxdesign/core/Grid';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {MultiSelector} from '@astryxdesign/core/MultiSelector';
import {Selector} from '@astryxdesign/core/Selector';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ChevronLeft, ChevronRight, Plus, Search} from 'lucide-react';
import {api, CHANNELS, NOTIFICATION_STATUSES, type Channel, type NotificationFilters, type NotificationStatus} from '../../../api';
import {channelLabel, formatTime, statusLabel} from '../display';
import {NotificationResults} from '../NotificationResults';
import {useQueryResult} from '../../../shared/useQueryResult';
import {RequestFeedback} from '../../../shared/RequestFeedback';
import {codePointLength, CUSTOMER_ID_MAX_LENGTH} from '../../../shared/text-validation';

function isOpenStatus(status: NotificationStatus) {
  return status !== 'ACCEPTED' && status !== 'FAILED';
}

const openStatuses = NOTIFICATION_STATUSES.filter(isOpenStatus);
const periods = [
  {value: 'default', label: '최근 3개월'},
  {value: '7', label: '최근 7일'},
  {value: '30', label: '최근 30일'},
  {value: 'custom', label: '날짜 직접 선택'},
];
const day = 86_400_000;
type CalendarDate = NonNullable<ComponentProps<typeof DateInput>['value']>;
type FiltersForm = {
  view: 'HISTORY' | 'OPEN'; customerId: string; channel: Channel | ''; statuses: NotificationStatus[];
  period: string; startDate: CalendarDate | ''; endDate: CalendarDate | '';
};
type Range = {from: string; to: string};
const emptyForm: FiltersForm = {view: 'HISTORY', customerId: '', channel: '', statuses: [], period: 'default', startDate: '', endDate: ''};

function readLink(search: string) {
  const params = new URLSearchParams(search);
  const view = params.get('view') === 'OPEN' ? 'OPEN' : 'HISTORY';
  const requestedStatuses = (params.get('status') ?? '').split(',');
  const allowedStatuses = view === 'OPEN' ? openStatuses : NOTIFICATION_STATUSES;
  const statuses = allowedStatuses.filter(status => requestedStatuses.includes(status));
  const from = params.get('from');
  const to = params.get('to');
  const range = view === 'HISTORY' && from && to && Number.isFinite(Date.parse(from)) && Number.isFinite(Date.parse(to))
    ? {from, to} : undefined;
  const form: FiltersForm = {...emptyForm, view, statuses, period: range ? 'dashboard' : 'default'};
  return {form, range};
}

function toFilters(form: FiltersForm, dashboardWindow?: Range): NotificationFilters {
  const customerId = form.customerId;
  if (codePointLength(customerId) > CUSTOMER_ID_MAX_LENGTH) {
    throw new Error(`고객 ID는 ${CUSTOMER_ID_MAX_LENGTH}자 이하로 입력해 주세요.`);
  }
  const filters: NotificationFilters = {
    view: form.view, size: 20, customerId: customerId || undefined, channel: form.channel || undefined,
    status: form.statuses,
  };
  if (form.view === 'OPEN' || form.period === 'default') return filters;
  if (form.period === 'dashboard') return {...filters, ...dashboardWindow};

  const now = Date.now();
  let from: number;
  let to = now;
  if (form.period === 'custom') {
    if (!form.startDate || !form.endDate) throw new Error('시작일과 종료일을 모두 선택해 주세요.');
    if (form.startDate > form.endDate) throw new Error('종료일을 시작일과 같거나 이후로 선택해 주세요.');
    const todayInSeoul = new Date(now + 9 * 3_600_000).toISOString().slice(0, 10);
    if (form.endDate > todayInSeoul) throw new Error('종료일은 오늘까지 선택할 수 있습니다.');
    from = Date.parse(form.startDate + 'T00:00:00+09:00');
    to = Math.min(Date.parse(form.endDate + 'T00:00:00+09:00') + day, now);
  } else {
    from = now - Number(form.period) * day;
  }
  return {...filters, from: new Date(from).toISOString(), to: new Date(to).toISOString()};
}

export default function Notifications({search}: {search: string}) {
  const [link] = useState(() => readLink(search));
  const [form, setForm] = useState(link.form);
  const [filters, setFilters] = useState(() => toFilters(link.form, link.range));
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [attempt, setAttempt] = useState(0);
  const [validation, setValidation] = useState('');
  const cursor = cursors[cursors.length - 1];
  const result = useQueryResult(useCallback((signal: AbortSignal) => api.notifications({...filters, cursor}, signal), [filters, cursor, attempt]));
  const statusOptions = form.view === 'OPEN' ? openStatuses : NOTIFICATION_STATUSES;

  function apply(next: FiltersForm) {
    try {
      const values = toFilters(next, link.range);
      setValidation('');
      setFilters(values);
      setCursors([null]);
    } catch (error) {
      setValidation(error instanceof Error ? error.message : '검색 조건을 확인해 주세요.');
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    apply(form);
  }
  function reset() {
    setForm(emptyForm);
    apply(emptyForm);
  }

  return (
    <VStack gap={6}>
      <HStack hAlign="between" vAlign="center" gap={4} wrap="wrap">
        <VStack gap={1}>
          <Heading level={1}>알림 목록</Heading>
          <Text type="supporting">고객, 채널 또는 상태로 알림의 발송 이력을 찾으세요.</Text>
        </VStack>
        <Button label="새 알림 등록" href="#/notifications/new" variant="primary" icon={<Plus size={16} aria-hidden="true" />} />
      </HStack>
      <Card>
        <form onSubmit={submit}>
          <VStack gap={4}>
            <Heading level={2}>검색 조건</Heading>
            <Grid columns={{minWidth: 185, max: 3, repeat: 'fit'}} gap={4}>
              <Selector label="조회 범위" options={[{value: 'HISTORY', label: '등록 이력'}, {value: 'OPEN', label: '미종결 알림'}]}
                value={form.view} onChange={value => {
                  const view = value === 'OPEN' ? 'OPEN' : 'HISTORY';
                  setForm({...form, view, statuses: view === 'OPEN' ? form.statuses.filter(isOpenStatus) : form.statuses});
                }}
              />
              <TextInput label="고객 ID" placeholder="고객 ID 정확히 입력" value={form.customerId} onChange={customerId => setForm({...form, customerId})} />
              <Selector label="발송 채널" value={form.channel || 'all'}
                options={[{value: 'all', label: '전체 채널'}, ...CHANNELS.map(value => ({value, label: channelLabel(value)}))]}
                onChange={value => setForm({...form, channel: CHANNELS.find(item => item === value) ?? ''})} />
              <MultiSelector label="알림 상태" value={form.statuses} placeholder="전체 상태"
                options={statusOptions.map(value => ({value, label: statusLabel(value)}))}
                onChange={values => setForm({...form, statuses: statusOptions.filter(status => values.includes(status))})} />
              {form.view === 'HISTORY' && <Selector label="등록 기간" value={form.period}
                options={link.range ? [...periods, {value: 'dashboard', label: '대시보드 선택 기간'}] : periods}
                onChange={period => setForm({...form, period})} />}
              {form.view === 'HISTORY' && form.period === 'custom' && (
                <>
                  <DateInput label="시작일" placeholder="시작 날짜 선택" value={form.startDate || undefined} onChange={value => setForm({...form, startDate: value ?? ''})} />
                  <DateInput label="종료일" placeholder="종료 날짜 선택" min={form.startDate || undefined} value={form.endDate || undefined} onChange={value => setForm({...form, endDate: value ?? ''})} />
                </>
              )}
            </Grid>
            {form.view === 'HISTORY' && form.period === 'custom' && <Text type="supporting">한국 시간 기준으로 최대 3개월까지 조회할 수 있습니다.</Text>}
            {form.view === 'HISTORY' && form.period === 'dashboard' && link.range &&
              <Text type="supporting">{formatTime(link.range.from)} – {formatTime(link.range.to)} · 한국 시간</Text>}
            {validation && <Banner status="warning" title={validation} />}
            <HStack gap={2} hAlign="end">
              <Button label="초기화" onClick={reset} />
              <Button label="검색" type="submit" variant="primary" icon={<Search size={16} aria-hidden="true" />} />
            </HStack>
          </VStack>
        </form>
      </Card>
      <Card>
        <VStack gap={4}>
          <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
            <Heading level={2}>조회 결과</Heading>
            {result.kind === 'success' && <Text type="supporting">{cursors.length}페이지 · {result.data.items.length}건 · 최신 등록순</Text>}
          </HStack>
          {result.kind === 'loading' && <Text as="p" color="secondary">알림을 불러오는 중입니다…</Text>}
          {result.kind === 'error' && <RequestFeedback error={result.error} title="알림을 불러오지 못했습니다" onRetry={() => setAttempt(value => value + 1)} />}
          {result.kind === 'success' && <NotificationResults items={result.data.items} emptyMessage="다른 조건으로 검색하거나 새 알림을 등록해 주세요." />}
          {(cursors.length > 1 || (result.kind === 'success' && result.data.hasNext)) && (
            <HStack hAlign="end" gap={2}>
              <Button label="이전 페이지" size="sm" icon={<ChevronLeft size={16} aria-hidden="true" />}
                isDisabled={cursors.length < 2} onClick={() => setCursors(values => values.slice(0, -1))} />
              <Button label="다음 페이지" size="sm" icon={<ChevronRight size={16} aria-hidden="true" />}
                isDisabled={result.kind !== 'success' || !result.data.hasNext || !result.data.nextCursor}
                onClick={() => {
                  if (result.kind === 'success' && result.data.hasNext && result.data.nextCursor) setCursors([...cursors, result.data.nextCursor]);
                }} />
            </HStack>
          )}
        </VStack>
      </Card>
    </VStack>
  );
}
