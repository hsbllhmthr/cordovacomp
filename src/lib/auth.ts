import { isSupabaseConfigured, supabase } from './supabase';

const LOCAL_SESSION_KEY = 'cordova_admin_session_v1';

export interface AdminSession {
  authenticated: boolean;
  email: string | null;
  mode: 'supabase' | 'local';
  accessToken?: string | null;
}

function readLocalSession(): AdminSession {
  if (typeof window === 'undefined') {
    return { authenticated: false, email: null, mode: 'local' };
  }
  const raw =
    window.localStorage.getItem(LOCAL_SESSION_KEY) ||
    window.sessionStorage.getItem(LOCAL_SESSION_KEY);
  if (!raw) {
    return { authenticated: false, email: null, mode: 'local' };
  }
  try {
    const parsed = JSON.parse(raw) as { email?: string };
    return {
      authenticated: true,
      email: parsed.email || 'admin@cordova.local',
      mode: 'local',
    };
  } catch {
    return { authenticated: false, email: null, mode: 'local' };
  }
}

export async function getAdminSession(): Promise<AdminSession> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.user) {
      return { authenticated: false, email: null, mode: 'supabase' };
    }
    return {
      authenticated: true,
      email: data.session.user.email || null,
      mode: 'supabase',
      accessToken: data.session.access_token || null,
    };
  }

  return readLocalSession();
}

export function subscribeAdminAuth(
  onChange: (session: AdminSession) => void
): () => void {
  if (isSupabaseConfigured && supabase) {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      onChange({
        authenticated: Boolean(session?.user),
        email: session?.user?.email || null,
        mode: 'supabase',
        accessToken: session?.access_token || null,
      });
    });

    return () => {
      subscription.unsubscribe();
    };
  }

  const handleStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_SESSION_KEY) {
      onChange(readLocalSession());
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener('storage', handleStorage);
  };
}

export async function signInAdmin(
  email: string,
  password: string,
  rememberMe: boolean
): Promise<{ ok: true; session: AdminSession } | { ok: false; error: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    return { ok: false, error: 'Harap masukkan email dan kata sandi.' };
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('invalid login credentials')) {
        return {
          ok: false,
          error: 'Email atau kata sandi admin tidak valid.',
        };
      }
      if (msg.includes('email not confirmed')) {
        return {
          ok: false,
          error: 'Akun admin belum terkonfirmasi di Supabase Authentication.',
        };
      }
      return {
        ok: false,
        error: error.message || 'Gagal masuk ke server autentikasi.',
      };
    }

    return {
      ok: true,
      session: {
        authenticated: true,
        email: data.user?.email || cleanEmail,
        mode: 'supabase',
        accessToken: data.session?.access_token || null,
      },
    };
  }

  // Fallback sesi lokal saat Supabase belum dikonfigurasi di .env
  const payload = JSON.stringify({
    email: cleanEmail,
    signedInAt: new Date().toISOString(),
  });
  if (rememberMe) {
    window.localStorage.setItem(LOCAL_SESSION_KEY, payload);
    window.sessionStorage.removeItem(LOCAL_SESSION_KEY);
  } else {
    window.sessionStorage.setItem(LOCAL_SESSION_KEY, payload);
    window.localStorage.removeItem(LOCAL_SESSION_KEY);
  }

  return {
    ok: true,
    session: {
      authenticated: true,
      email: cleanEmail,
      mode: 'local',
    },
  };
}

export async function signOutAdmin(): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut();
  }
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(LOCAL_SESSION_KEY);
    window.sessionStorage.removeItem(LOCAL_SESSION_KEY);
  }
}
