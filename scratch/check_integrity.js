
const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../backend/.env') });

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkIntegrity() {
  // 1. Get all academies
  const { data: academies, error: acaError } = await supabase.from('academies').select('id, academy_name, owner_user_id');
  if (acaError) return console.error('Error fetching academies:', acaError.message);

  console.log('--- Academies ---');
  academies.forEach(a => console.log(`ID: ${a.id} | Name: ${a.academy_name} | Owner: ${a.owner_user_id}`));

  // 2. Get all users from auth.users (requires service_role)
  const { data: { users }, error: userError } = await supabase.auth.admin.listUsers();
  if (userError) return console.error('Error fetching users:', userError.message);

  console.log('\n--- Auth Users ---');
  users.forEach(u => {
    console.log(`ID: ${u.id} | Email: ${u.email} | Role: ${u.user_metadata?.role} | AcademyID: ${u.user_metadata?.academy_id}`);
  });

  // 3. Find if any user is an owner but lacks an academy
  const owners = users.filter(u => u.user_metadata?.role === 'Owner');
  owners.forEach(o => {
    const academy = academies.find(a => a.owner_user_id === o.id);
    if (!academy) {
       console.log(`\n[WARNING] Owner ${o.email} (${o.id}) has NO academy record!`);
    } else {
       console.log(`\nOwner ${o.email} correctly owns academy ${academy.academy_name}`);
       if (o.user_metadata?.academy_id !== academy.id) {
          console.log(`[FIX] Updating user metadata academy_id to ${academy.id}`);
          // Update user metadata
          supabase.auth.admin.updateUserById(o.id, { user_metadata: { ...o.user_metadata, academy_id: academy.id } });
       }
    }
  });
}

checkIntegrity();
