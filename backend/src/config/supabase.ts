import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!supabaseUrl || !supabaseKey) {
  console.error('Warning: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is perfectly missing in .env');
}

export const supabase = createClient(supabaseUrl, supabaseKey);

/**
 * Creates a scoped Supabase client using the user's JWT.
 * This client respects Row Level Security (RLS) in the database.
 */
export const getSupabase = (accessToken?: string) => {
  if (accessToken) {
    return createClient(supabaseUrl, supabaseKey, {
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    });
  }
  return supabase; // Fallback to service_role client for internal/cron actions
};
