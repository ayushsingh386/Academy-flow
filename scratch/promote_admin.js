const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '..', 'backend', '.env') });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function promoteToSuperAdmin(email) {
  const { data: { users }, error: listError } = await supabase.auth.admin.listUsers();
  if (listError) {
    console.error('Error fetching users:', listError);
    return;
  }

  const user = users.find(u => u.email === email);
  if (!user) {
    console.error(`User with email ${email} not found.`);
    return;
  }

  console.log(`Promoting ${email} (ID: ${user.id}) to super_admin...`);

  const { error: updateError } = await supabase.auth.admin.updateUserById(user.id, {
    app_metadata: { role: 'super_admin' },
    user_metadata: { role: 'super_admin' }
  });

  if (updateError) {
    console.error('Error updating user:', updateError);
  } else {
    console.log('Successfully promoted user to super_admin in both metadata stores.');
  }
}

const targetEmail = 'ayushsingh43723@gmail.com';
promoteToSuperAdmin(targetEmail);
