
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://muvjgopelgzcwnqpcqsm.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_0n5egImjnR-hGa-JNfDTdQ_r8IOMNhF';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function checkAcademies() {
  const { data, error } = await supabase
    .from('academies')
    .select('id, academy_name, status');
  
  if (error) {
    console.error(error);
    return;
  }
  
  console.log('Academies:', JSON.stringify(data, null, 2));
}

checkAcademies();
