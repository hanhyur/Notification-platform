import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { LogIn, RadioTower } from 'lucide-react';
import { api, ApiError } from '../../api';
import { RequestFeedback } from '../../shared/RequestFeedback';
import type { OperatorSession } from '../../contracts/types';

interface LoginProps {
  onLogin: (session: OperatorSession) => void;
  notice: string;
  connectionError: unknown;
  onReconnect: () => void;
}

export default function Login({ onLogin, notice, connectionError, onReconnect }: LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    setError(null);
    if (!username.trim() || !password) {
      setError(new ApiError(400, 'MISSING_LOGIN', '아이디와 비밀번호를 모두 입력해 주세요.'));
      return;
    }
    submitting.current = true;
    setPending(true);
    try {
      onLogin(await api.login(username.trim(), password));
    } catch (reason) {
      setError(reason);
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <main className="signin-page">
      <section className="signin-cover" aria-label="알림 운영 콘솔 소개">
        <img src={import.meta.env.BASE_URL + 'notification-studio.jpg'} alt="" fetchPriority="high" />
        <p className="cover-brand"><RadioTower size={22} aria-hidden="true" /> 알림 플랫폼</p>
        <header className="cover-caption">
          <p className="cover-title">알림 운영 콘솔</p>
          <p>등록부터 발송 결과까지,<br />알림의 흐름을 한곳에서 확인하세요.</p>
        </header>
      </section>
      <section className="signin-form" aria-labelledby="signin-heading">
        <header>
          <h1 id="signin-heading">운영자 로그인</h1>
          <p>운영자 계정으로 로그인해 발송 현황을 확인하세요.</p>
        </header>
        <form onSubmit={submit}>
          <VStack gap={5}>
            {notice && <p role="status">{notice}</p>}
            {Boolean(connectionError) && !error && <RequestFeedback title="서버 연결을 확인해 주세요" error={connectionError} onRetry={onReconnect} />}
            {Boolean(error) && <RequestFeedback title="로그인할 수 없습니다" error={error} />}
            <TextInput label="아이디" htmlName="username" autoComplete="username" size="lg"
              value={username} onChange={setUsername} isDisabled={pending} />
            <TextInput label="비밀번호" htmlName="password" autoComplete="current-password" size="lg"
              type="password" value={password} onChange={setPassword} isDisabled={pending} />
            <Button type="submit" label="로그인" icon={<LogIn size={17} aria-hidden="true" />}
              variant="primary" size="lg" width="100%" isLoading={pending} />
          </VStack>
        </form>
      </section>
    </main>
  );
}
