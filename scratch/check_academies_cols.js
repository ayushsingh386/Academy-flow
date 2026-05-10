const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://muvjgopelgzcwnqpcqsm.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_0n5egImjnR-hGa-JNfDTdQ_r8IOMNhF';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function checkAcademiesColumns() {
    console.log('Checking academies columns...');
    const { data, error } = await supabase.from('academies').select('*').limit(1);
    if (error) {
        console.log('Error:', error.message);
    } else {
        console.log('Columns:', Object.keys(data[0] || {}));
    }
}

checkAcademiesColumns();
