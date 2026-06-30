import { supabase } from './config/supabase';

async function main() {
  const { data, error } = await supabase.from('batches').select('id, name, days, time_slot, academy_id').limit(5);
  if (error) {
    console.error('Error fetching batches:', error);
  } else {
    console.log('Sample batches:', JSON.stringify(data, null, 2));
  }
}

main().catch(console.error);
