import { supabase } from '../config/supabase';

async function listUsers() {
  console.log('Fetching users...');
  
  // Use admin API to list users
  const { data: { users }, error } = await supabase.auth.admin.listUsers();
    
  if (error) {
    console.error('Error fetching users:', error.message);
  } else {
    console.log(`Found ${users.length} users.`);
    users.forEach(u => {
        console.log(`- ID: ${u.id}, Email: ${u.email}, Role: ${u.user_metadata?.role}, AcademyID: ${u.user_metadata?.academy_id}`);
    });
  }
}

listUsers();
