const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://muvjgopelgzcwnqpcqsm.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_0n5egImjnR-hGa-JNfDTdQ_r8IOMNhF';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const DEFAULT_ACADEMY_ID = '00000000-0000-0000-0000-000000000000';

async function restoreDefaultAcademy() {
  console.log('Restoring default academy...');
  
  const { data, error } = await supabase
    .from('academies')
    .upsert({
      id: DEFAULT_ACADEMY_ID,
      academy_name: 'Imperial Chess World',
      subscription_plan: 'Pro (Internal)',
      status: 'approved',
      subscription_status: 'active',
      slug: 'imperial-chess-world',
      created_at: new Date().toISOString()
    })
    .select()
    .single();

  if (error) {
    console.error('Error restoring default academy:', error.message);
  } else {
    console.log('Default academy restored:', data);
  }
}

restoreDefaultAcademy();
