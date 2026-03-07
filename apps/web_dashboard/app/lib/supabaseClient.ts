import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Missing Supabase environment variables. Please check .env.local');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

// On page load — if session is expired, try to refresh; if that fails, redirect to login.
// Guest routes (/guest/*) are intentionally unauthenticated — skip redirect for them.
if (typeof window !== 'undefined') {
  supabase.auth.getSession().then(async ({ data }) => {
    if (!data?.session) {
      const { error } = await supabase.auth.refreshSession();
      if (error) {
        const path = window.location.pathname;
        const isPublic = path.startsWith('/login') || path.startsWith('/guest');
        if (!isPublic) {
          console.warn('[supabase] Session expired and refresh failed — redirecting to login');
          window.location.href = '/login';
        }
      }
    }
  });

  // Keep localStorage token in sync when Supabase auto-refreshes the session
  supabase.auth.onAuthStateChange((event, session) => {
    if (session?.access_token) {
      localStorage.setItem('maa_token', session.access_token);
      localStorage.setItem('sb-access-token', session.access_token);
    }
    if (event === 'TOKEN_REFRESHED') {
      console.log('[supabase] Token refreshed successfully');
    }
    if (event === 'SIGNED_OUT') {
      localStorage.removeItem('maa_token');
      localStorage.removeItem('sb-access-token');
    }
  });
}
