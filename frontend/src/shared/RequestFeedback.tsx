import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { ApiError } from './http/client';

export function fieldStatus(message?: string) {
  return message ? { type: 'error' as const, message } : undefined;
}

interface Props {
  error: unknown;
  title: string;
  onRetry?: () => void;
}

export function RequestFeedback({ error, title, onRetry }: Props) {
  const problem = error instanceof ApiError ? error : undefined;
  const description = [...new Set([
    problem?.message ?? '잠시 후 다시 시도해 주세요.',
    ...Object.values(problem?.fieldErrors ?? {}).flat(),
    problem?.code ? `오류 코드 ${problem.code}` : null,
    problem?.requestId ? `요청 ID ${problem.requestId}` : null,
  ].filter(Boolean))].join(' · ');
  return <Banner status="error" title={title} description={description}
    endContent={onRetry ? <Button label="다시 시도" variant="secondary" size="sm" onClick={onRetry} /> : undefined} />;
}
