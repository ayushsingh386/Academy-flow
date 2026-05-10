const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '..', 'backend', '.env') });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkUsers() {
  const { data: { users }, error } = await supabase.auth.admin.listUsers();
  if (error) {
    console.error('Error fetching users:', error);
    return;
  }

  console.log('--- Users in System ---');
  users.forEach(u => {
    console.log(`Email: ${u.email}`);
    console.log(`User Metadata Role: ${u.user_metadata?.role || 'None'}`);
    console.log(`App Metadata Role: ${u.app_metadata?.role || 'None'}`);
    console.log(`ID: ${u.id}`);
    console.log('---------------------');
  });
}

checkUsers();
