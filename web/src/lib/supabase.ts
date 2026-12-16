import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

if (!url || !publishableKey) {
  console.warn('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in the deployment environment.');
}

export const supabase = createClient(url || 'https://sfaieuuxyuhzovhfocdx.supabase.co', publishableKey || '', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
