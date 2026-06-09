import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
);

export async function logCronRun(
  cronName: string,
  status: 'success' | 'error' | 'no_work',
  recordsProcessed: number = 0,
  errorMessage?: string,
  durationMs?: number
) {
  try {
    await supabase.from('cron_health_log').insert({
      cron_name: cronName,
      status,
      records_processed: recordsProcessed,
      error_message: errorMessage || null,
      duration_ms: durationMs || null,
    });
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error('[cronLogger] Failed to log cron health:', errMsg);
  }
}
