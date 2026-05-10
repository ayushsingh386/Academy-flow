
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://muvjgopelgzcwnqpcqsm.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_0n5egImjnR-hGa-JNfDTdQ_r8IOMNhF';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const ACADEMY_IDS = [
  '636941ed-bb95-41bd-b063-13f0280d8a2c',
  '00000000-0000-0000-0000-000000000000' // Clearing both since both are named Imperial Chess World
];

async function clearRecords() {
  for (const id of ACADEMY_IDS) {
    console.log(`Clearing records for academy: ${id}`);
    
    const tables = [
      'leads', 'students', 'batches', 'coaches', 'payments', 
      'attendance', 'follow_ups', 'assignments', 'demos', 
      'communications', 'emergency_logs', 'activities',
      'tasks', 'messages', 'whatsapp_logs', 'syllabus_progress'
    ];
    
    for (const table of tables) {
      try {
        const { error } = await supabase.from(table).delete().eq('academy_id', id);
        if (error) {
          // Some tables might not exist or have different column names, ignore errors for now
          console.warn(`Could not clear ${table}: ${error.message}`);
        } else {
          console.log(`Cleared ${table}`);
        }
      } catch (err) {
        console.warn(`Error clearing ${table}: ${err.message}`);
      }
    }
    
    // Finally delete the academy itself
    const { error: acError } = await supabase.from('academies').delete().eq('id', id);
    if (acError) {
      console.error(`Error deleting academy ${id}: ${acError.message}`);
    } else {
      console.log(`Deleted academy ${id}`);
    }
  }
  
  // Optionally clear users associated with these academies
  const { data: { users }, error: userError } = await supabase.auth.admin.listUsers();
  if (!userError) {
    const usersToDelete = users.filter(u => 
      ACADEMY_IDS.includes(u.user_metadata?.academy_id) || 
      ACADEMY_IDS.includes(u.app_metadata?.academy_id)
    );
    
    for (const user of usersToDelete) {
      if (user.email === 'ayushsingh43723@gmail.com') continue; // Keep super admin
      
      const { error: delError } = await supabase.auth.admin.deleteUser(user.id);
      if (delError) {
        console.error(`Error deleting user ${user.email}: ${delError.message}`);
      } else {
        console.log(`Deleted user ${user.email}`);
      }
    }
  }

  console.log('Database cleanup complete.');
}

clearRecords();
