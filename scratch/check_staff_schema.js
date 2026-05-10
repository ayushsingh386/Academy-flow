const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://muvjgopelgzcwnqpcqsm.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_0n5egImjnR-hGa-JNfDTdQ_r8IOMNhF';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function checkStaffColumns() {
  const { data, error } = await supabase.rpc('get_table_columns', { table_name: 'staff' });
  
  if (error) {
    // If rpc doesn't exist, try querying columns directly
    const { data: cols, error: colError } = await supabase
      .from('staff')
      .select('*')
      .limit(0);
      
    if (colError) {
      console.error('Error fetching columns:', colError.message);
    } else {
      console.log('Successfully connected to staff table.');
      // We can't see column names easily without data, let's try a different way
    }
  } else {
    console.log('Columns:', data);
  }
}

async function checkSchema() {
    // A better way to get columns in Postgres
    const { data, error } = await supabase.rpc('get_schema_info', { t_name: 'staff' });
    if (error) {
        // Try a direct SQL query via a workaround if possible, or just try an insert and see the error
        console.log('Trying to insert a dummy record to see if permissions column exists...');
        const { error: insertError } = await supabase
            .from('staff')
            .insert({
                academy_id: '00000000-0000-0000-0000-000000000000',
                username: 'test_check_columns',
                password_hash: 'test',
                role: 'Admin',
                permissions: []
            });
            
        if (insertError) {
            console.log('Insert error:', insertError.message);
            if (insertError.message.includes('permissions')) {
                console.log('CONFIRMED: permissions column does NOT exist.');
            }
        } else {
            console.log('Insert succeeded: permissions column EXISTS.');
            // Clean up
            await supabase.from('staff').delete().eq('username', 'test_check_columns');
        }
    }
}

checkSchema();
