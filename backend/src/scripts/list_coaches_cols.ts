import { supabase } from '../config/supabase';
import * as dotenv from 'dotenv';
dotenv.config();

async function listCols() {
  console.log('Fetching columns for "coaches" table...');
  const { data, error } = await supabase
    .from('coaches')
    .select('*')
    .limit(1);

  if (error) {
    console.error('Error:', error.message);
    return;
  }

  if (data && data.length > 0) {
    console.log('Columns found in first row:', Object.keys(data[0]));
  } else {
    console.log('No rows found in "coaches" table.');
  }
}

listCols();
