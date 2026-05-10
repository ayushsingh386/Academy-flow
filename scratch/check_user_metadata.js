const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://muvjgopelgzcwnqpcqsm.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_0n5egImjnR-hGa-JNfDTdQ_r8IOMNhF';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function checkUsers() {
  const { data: { users }, error } = await supabase.auth.admin.listUsers();
  if (error) {
    console.error('Error fetching users:', error.message);
    return;
  }
  console.log('Users found:', users.length);
  users.forEach(u => {
    console.log(`User: ${u.email}, ID: ${u.id}`);
    console.log(`  Metadata: ${JSON.stringify(u.user_metadata)}`);
    console.log(`  App Metadata: ${JSON.stringify(u.app_metadata)}`);
  });
}

checkUsers();
