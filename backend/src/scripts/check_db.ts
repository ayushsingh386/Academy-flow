import { supabase } from '../config/supabase';

async function checkDb() {
  console.log('Checking database...');
  
  // 1. Check "Imperial Chess World" academy
  const { data: academy, error: academyError } = await supabase
    .from('academies')
    .select('*')
    .ilike('academy_name', '%Imperial Chess World%')
    .maybeSingle();
    
  if (academyError) {
    console.error('Error fetching academy:', academyError.message);
  } else if (academy) {
    console.log('Found Academy:', JSON.stringify(academy, null, 2));
    
    // 2. Check for owner
    if (academy.owner_user_id) {
        console.log('Academy has owner_user_id:', academy.owner_user_id);
    } else {
        console.warn('Academy MISSING owner_user_id!');
    }
    
    // 3. Check for students
    const { count: studentCount, error: studentError } = await supabase
        .from('students')
        .select('*', { count: 'exact', head: true })
        .eq('academy_id', academy.id);
        
    console.log(`Student Count: ${studentCount}`);
  } else {
    console.log('Academy "Imperial Chess World" NOT FOUND.');
  }
}

checkDb();
