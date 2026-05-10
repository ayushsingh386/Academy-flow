
import { supabase } from './src/config/supabase';

async function checkUsersTable() {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .limit(1);
  
  if (error) {
    console.error('Error fetching users:', error);
    return;
  }
  
  if (data && data.length > 0) {
    console.log('Users table columns:', Object.keys(data[0]));
  } else {
    console.log('Users table is empty or could not fetch columns');
  }
}

checkUsersTable();
