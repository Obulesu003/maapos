import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !supabaseAnonKey) {
    console.warn('Missing Supabase environment variables. Please check .env.local');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Restore session on page load — ensures RLS-protected queries work immediately
if (typeof window !== 'undefined') {
  supabase.auth.getSession().then(({ data }) => {
    if (!data?.session) {
      supabase.auth.refreshSession();
    }
  });
}

// Keep localStorage token in sync when Supabase auto-refreshes the session
if (typeof window !== 'undefined') {
  supabase.auth.onAuthStateChange((_event, session) => {
    if (session?.access_token) {
      localStorage.setItem('maa_token', session.access_token);
      localStorage.setItem('sb-access-token', session.access_token);
    }
  });
}
