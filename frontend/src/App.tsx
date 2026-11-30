import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Button } from '@astryxdesign/core/Button';
import { VStack } from '@astryxdesign/core/VStack';
import { LayoutDashboard, List, LogOut, Plus, RadioTower, UserRound } from 'lucide-react';
import { api, SESSION_EXPIRED_EVENT } from './api';
import Login from './Login';
import { RequestFeedback } from './RequestFeedback';
import type { OperatorSession } from './types';

const Overview = lazy(() => import('./Overview'));
const Notifications = lazy(() => import('./Notifications'));
const Register = lazy(() => import('./Register'));
const Detail = lazy(() => import('./Detail'));

const destinations = [
  { path: '/', label: '대시보드', icon: LayoutDashboard },
  { path: '/notifications', label: '알림 목록', icon: List },
  { path: '/notifications/new', label: '알림 등록', icon: Plus },
];
const detailRoute = /^\/notifications\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i;
const currentRoute = () => window.location.hash.slice(1) || '/';

class PageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return (
      <VStack gap={3}>
        <h1>화면을 열 수 없습니다</h1>
        <p>연결을 확인한 뒤 현재 주소를 다시 열어 주세요.</p>
        <Button label="화면 다시 열기" onClick={() => window.location.reload()} />
      </VStack>
    );
    return this.props.children;
  }
}

export default function App() {
  const [route, setRoute] = useState(currentRoute);
  const [session, setSession] = useState<OperatorSession | null>(null);
  const [checking, setChecking] = useState(true);
  const [check, setCheck] = useState(0);
  const [notice, setNotice] = useState('');
  const [connectionError, setConnectionError] = useState<unknown>(null);
  const [logoutError, setLogoutError] = useState<unknown>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const path = route.split('?')[0];
  const detailId = path.match(detailRoute)?.[1];
  const activePath = detailId ? '/notifications' : path;
  const title = detailId ? '알림 상세' : destinations.find(item => item.path === path)?.label || '페이지를 찾을 수 없습니다';

  useEffect(() => {
    const navigate = () => { setRoute(currentRoute()); window.scrollTo(0, 0); };
    const skipToMain = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      const main = document.querySelector('main[id], [role="main"][id]');
      if (main instanceof HTMLElement && link?.getAttribute('href') === '#' + main.id) {
        event.preventDefault();
        main.focus();
        main.scrollIntoView({ block: 'start' });
      }
    };
    const expired = () => {
      setSession(null);
      setLogoutError(null);
      setNotice('세션이 만료되었습니다. 다시 로그인해 주세요.');
    };
    window.addEventListener('hashchange', navigate);
    window.addEventListener(SESSION_EXPIRED_EVENT, expired);
    document.addEventListener('click', skipToMain);
    return () => {
      window.removeEventListener('hashchange', navigate);
      window.removeEventListener(SESSION_EXPIRED_EVENT, expired);
      document.removeEventListener('click', skipToMain);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    api.session(controller.signal).then(value => {
      if (!controller.signal.aborted) { setSession(value); setConnectionError(null); }
    }).catch(reason => {
      if (!controller.signal.aborted) setConnectionError(reason);
    }).finally(() => {
      if (!controller.signal.aborted) setChecking(false);
    });
    return () => controller.abort();
  }, [check]);

  useEffect(() => {
    document.title = (session ? title : '운영자 로그인') + ' · 알림 플랫폼';
  }, [title, session]);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await api.logout();
      setSession(null);
      setNotice('');
      window.location.hash = '/';
    } catch (reason) {
      setLogoutError(reason);
    } finally {
      setLoggingOut(false);
    }
  }

  if (checking) return <main className="load-screen" role="status">운영자 세션을 확인하는 중입니다…</main>;
  if (!session) return <Login notice={notice} connectionError={connectionError}
    onReconnect={() => { setChecking(true); setCheck(value => value + 1); }}
    onLogin={value => { setConnectionError(null); setNotice(''); setSession(value); }} />;

  const navigation = (
    <header className="console-bar">
      <a href="#/" className="console-brand"><RadioTower size={23} aria-hidden="true" />알림 플랫폼</a>
      <nav aria-label="주 메뉴" className="console-nav">
        {destinations.map(({ path: item, label, icon: Glyph }) =>
          <a key={item} href={'#' + item} aria-current={activePath === item ? 'page' : undefined}>
            <Glyph size={16} aria-hidden="true" />{label}
          </a>)}
      </nav>
      <aside className="operator-tools" aria-label="운영자 계정">
        <p><UserRound size={15} aria-hidden="true" />{session.displayName}</p>
        <Button label="로그아웃" variant="ghost" size="sm" icon={<LogOut size={16} aria-hidden="true" />}
          onClick={logout} isLoading={loggingOut} />
      </aside>
    </header>
  );
  return <AppShell height="auto" variant="section" contentPadding={0} topNav={navigation} mobileNav={false}>
    <section className="console-content" aria-label={title} key={route}>
      {Boolean(logoutError) && <RequestFeedback title="로그아웃하지 못했습니다" error={logoutError} onRetry={logout} />}
      <PageBoundary>
        <Suspense fallback={<p role="status">화면을 불러오는 중입니다…</p>}>
          {path === '/' ? <Overview /> : path === '/notifications' ? <Notifications /> :
            path === '/notifications/new' ? <Register /> : detailId ? <Detail id={detailId} /> :
            <VStack gap={4}><h1>페이지를 찾을 수 없습니다</h1><Button label="대시보드로 이동" href="#/" /></VStack>}
        </Suspense>
      </PageBoundary>
    </section>
  </AppShell>;
}
