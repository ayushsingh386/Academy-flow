
import { supabase } from './src/config/supabase';

async function checkRelationships() {
  // Check a sample demo session and its joined coach
  const { data, error } = await supabase
    .from('demo_sessions')
    .select(`
      id,
      coach_id,
      coach:users!coach_id(*)
    `)
    .limit(1);
  
  if (error) {
    console.error('Error fetching demo_sessions with coach:', error);
  } else {
    console.log('Demo Session Join Result:', JSON.stringify(data, null, 2));
  }

  // Check staff table columns
  const { data: staffData } = await supabase.from('staff').select('*').limit(1);
  if (staffData && staffData.length > 0) {
    console.log('Staff table columns:', Object.keys(staffData[0]));
  }
}

checkRelationships();
