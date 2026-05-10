const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://muvjgopelgzcwnqpcqsm.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_0n5egImjnR-hGa-JNfDTdQ_r8IOMNhF';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function checkColumns() {
    console.log('Checking experience_years and specialization...');
    const { error: insertError } = await supabase
        .from('staff')
        .insert({
            academy_id: '00000000-0000-0000-0000-000000000000',
            username: 'test_check_extra',
            password_hash: 'test',
            role: 'Admin',
            experience_years: 5,
            specialization: 'Chess'
        });
        
    if (insertError) {
        console.log('Insert error:', insertError.message);
    } else {
        console.log('Insert succeeded: Columns exist.');
        await supabase.from('staff').delete().eq('username', 'test_check_extra');
    }
}

checkColumns();
