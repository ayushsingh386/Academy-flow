const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://muvjgopelgzcwnqpcqsm.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_0n5egImjnR-hGa-JNfDTdQ_r8IOMNhF';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function checkCoaches() {
  const { data, error } = await supabase.from('coaches').select('*');
  if (error) {
    console.error('Error fetching coaches:', error.message);
    return;
  }
  console.log('Coaches count:', data.length);
  console.log('Coaches:', JSON.stringify(data, null, 2));
}

checkCoaches();
