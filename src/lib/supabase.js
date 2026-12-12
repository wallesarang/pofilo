import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!supabaseUrl || !supabaseServiceKey) {
  console.warn('Supabase URL or Service Key is missing. Analytics will not work correctly.');
}

// We use the service_role key to bypass RLS since we handle auth via our own JWT mechanism
// Use a placeholder if variables are not present to prevent compile-time crashes
export const supabase = (supabaseUrl && supabaseServiceKey)
  ? createClient(supabaseUrl, supabaseServiceKey)
  : createClient('https://placeholder-url.supabase.co', 'placeholder-key');

