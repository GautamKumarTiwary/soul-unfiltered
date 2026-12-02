import { useCallback, useEffect, useState } from 'react';
import { SessionProvider, useSession } from './context/SessionContext';
import { SocketProvider } from './context/SocketContext';
import { WelcomeScreen } from './components/WelcomeScreen';
import { ChatLayout } from './components/ChatLayout';
import { InstagramChannelPop } from './components/InstagramChannelPop';
import { AdminPage } from './components/AdminPage';
import { AccessDeniedPage } from './components/AccessDeniedPage';

function normalizePath(pathname) {
  if (!pathname || pathname === '/') return '/';
  return pathname.replace(/\/+$/, '') || '/';
}

function PublicChatShell() {
  const { isJoined } = useSession();
  return (
    <>
      {isJoined ? <ChatLayout /> : <WelcomeScreen />}
      <InstagramChannelPop isInChat={isJoined} />
    </>
  );
}

export default function App() {
  const [pathname, setPathname] = useState(() => normalizePath(window.location.pathname));

  useEffect(() => {
    const onPopState = () => {
      setPathname(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextPath) => {
    const clean = normalizePath(nextPath);
    if (window.location.pathname !== clean) {
      window.history.pushState({}, '', clean);
    }
    setPathname(clean);
  }, []);

  if (pathname === '/unfiltered') {
    return (
      <AdminPage
        onRedirectAccessDenied={() => navigate('/access-denied')}
        onNavigateHome={() => navigate('/')}
      />
    );
  }

  if (pathname === '/access-denied') {
    return <AccessDeniedPage onReturnHome={() => navigate('/')} />;
  }

  return (
    <SessionProvider>
      <SocketProvider>
        <PublicChatShell />
      </SocketProvider>
    </SessionProvider>
  );
}
