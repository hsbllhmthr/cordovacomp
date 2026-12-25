import React, { useState, useEffect, Suspense, lazy } from 'react';
import { HelmetProvider } from 'react-helmet-async';
import { HomePage } from '@/pages/HomePage';
import {
  getAdminSession,
  subscribeAdminAuth,
  signOutAdmin,
  type AdminSession,
} from '@/lib/auth';
import {
  refreshCmsFromSupabase,
  syncSupabaseRealtimeAuth,
} from '@/lib/cmsStore';

const AdminLoginPage = lazy(() =>
  import('@/pages/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminDashboardPage = lazy(() =>
  import('@/pages/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  }))
);
const ArticleDetailPage = lazy(() =>
  import('@/pages/ArticleDetailPage').then((m) => ({
    default: m.ArticleDetailPage,
  }))
);

const PageLoader: React.FC = () => (
  <div className="min-h-screen w-full bg-white flex items-center justify-center">
    <div className="w-7 h-7 rounded-full border-2 border-neutral-200 border-t-[#14355A] animate-spin" />
  </div>
);

type AppRouteState =
  | { view: 'home' }
  | { view: 'login' }
  | { view: 'dashboard' }
  | { view: 'article'; articleKey: string };

function resolveRoute(): AppRouteState {
  if (typeof window === 'undefined') return { view: 'home' };
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();

  // SEO-friendly slug route: /berita/:slug atau /#berita/:slug (juga mendukung ID numerik)
  const pathArticleMatch = path.match(/^\/berita\/([^/?#]+)\/?$/);
  if (pathArticleMatch) {
    return { view: 'article', articleKey: decodeURIComponent(pathArticleMatch[1]) };
  }

  const hashArticleMatch = hash.match(/^#berita\/([^/?#]+)\/?$/);
  if (hashArticleMatch) {
    return { view: 'article', articleKey: decodeURIComponent(hashArticleMatch[1]) };
  }

  if (path.includes('/dashboard') || hash === '#dashboard') {
    return { view: 'dashboard' };
  }

  if (
    path.startsWith('/admin') ||
    path === '/login' ||
    hash === '#admin' ||
    hash === '#login'
  ) {
    return { view: 'login' };
  }

  return { view: 'home' };
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<AppRouteState>(resolveRoute);
  const [authChecked, setAuthChecked] = useState(false);
  const [adminSession, setAdminSession] = useState<AdminSession>({
    authenticated: false,
    email: null,
    mode: 'local',
  });

  useEffect(() => {
    let active = true;
    void getAdminSession().then((session) => {
      if (!active) return;
      setAdminSession(session);
      setAuthChecked(true);
      syncSupabaseRealtimeAuth(session.accessToken ?? null);
      if (session.authenticated) {
        void refreshCmsFromSupabase();
      }
    });

    const unsubscribeAuth = subscribeAdminAuth((nextSession) => {
      setAdminSession(nextSession);
      setAuthChecked(true);
      syncSupabaseRealtimeAuth(nextSession.accessToken ?? null);
      if (nextSession.authenticated) {
        void refreshCmsFromSupabase();
      }
    });

    return () => {
      active = false;
      unsubscribeAuth();
    };
  }, []);

  useEffect(() => {
    const handleLocationChange = () => {
      setRoute(resolveRoute());
    };

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);

    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  // Route guard: arahkan akses langsung ke /#dashboard ke /#login jika belum login
  useEffect(() => {
    if (authChecked && route.view === 'dashboard' && !adminSession.authenticated) {
      window.history.replaceState(null, '', '/#login');
      setRoute({ view: 'login' });
    }
  }, [authChecked, route.view, adminSession.authenticated]);

  const navigateToHome = (sectionHash?: string) => {
    const targetHash = sectionHash?.startsWith('#') ? sectionHash : '';
    window.history.pushState(null, '', targetHash ? `/${targetHash}` : '/');
    setRoute({ view: 'home' });

    if (targetHash) {
      window.setTimeout(() => {
        const el = document.getElementById(targetHash.slice(1));
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const navigateToLogin = () => {
    window.history.pushState(null, '', '/#login');
    window.location.hash = 'login';
    setRoute({ view: 'login' });
  };

  const handleLogout = async () => {
    await signOutAdmin();
    syncSupabaseRealtimeAuth(null);
    setAdminSession((prev) => ({
      ...prev,
      authenticated: false,
      email: null,
      accessToken: null,
    }));
    navigateToLogin();
  };

  const navigateToDashboard = async () => {
    const session = await getAdminSession();
    setAdminSession(session);
    setAuthChecked(true);
    syncSupabaseRealtimeAuth(session.accessToken ?? null);
    window.history.pushState(null, '', '/#dashboard');
    window.location.hash = 'dashboard';
    setRoute({ view: 'dashboard' });
    void refreshCmsFromSupabase();
  };

  const navigateToArticle = (articleKey: string) => {
    const cleanKey = encodeURIComponent(articleKey);
    window.history.pushState(null, '', `/berita/${cleanKey}`);
    setRoute({ view: 'article', articleKey });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <HelmetProvider>
      {route.view === 'home' ? (
        <HomePage />
      ) : (
        <Suspense fallback={<PageLoader />}>
          {route.view === 'dashboard' ? (
            !authChecked ? (
              <PageLoader />
            ) : adminSession.authenticated ? (
              <AdminDashboardPage
                adminEmail={adminSession.email}
                onNavigateHome={() => navigateToHome()}
                onLogout={() => {
                  void handleLogout();
                }}
                onPreviewArticle={navigateToArticle}
              />
            ) : (
              <AdminLoginPage
                onNavigateHome={() => navigateToHome()}
                onLoginSuccess={() => {
                  void navigateToDashboard();
                }}
              />
            )
          ) : route.view === 'login' ? (
            <AdminLoginPage
              onNavigateHome={() => navigateToHome()}
              onLoginSuccess={() => {
                void navigateToDashboard();
              }}
            />
          ) : (
            <ArticleDetailPage
              articleKey={route.articleKey}
              onNavigateHome={navigateToHome}
              onSelectArticle={navigateToArticle}
            />
          )}
        </Suspense>
      )}
    </HelmetProvider>
  );
};

export default App;
