
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

async function testKey() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  console.log('Testing Supabase URL:', url);
  console.log('Testing Key (first 10 chars):', key?.substring(0, 10));

  const supabase = createClient(url!, key!);
  
  const { data, error } = await supabase.from('academies').select('count', { count: 'exact', head: true });
  
  if (error) {
    console.error('Key Test FAILED:', error.message);
  } else {
    console.log('Key Test SUCCESSFUL. Academy count:', data);
  }

  // Test Auth
  const { data: users, error: authError } = await supabase.auth.admin.listUsers();
  if (authError) {
    console.error('Auth Admin Test FAILED:', authError.message);
  } else {
    console.log('Auth Admin Test SUCCESSFUL. User count:', users.users.length);
  }
}

testKey();
