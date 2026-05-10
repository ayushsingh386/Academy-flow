const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '..', 'backend', '.env') });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkAcademy(ownerId) {
  const { data: academy, error } = await supabase
    .from('academies')
    .select('*')
    .limit(1);
  
  if (error) console.error(error);
  console.log(`First academy record:`, academy?.[0] || 'None');
}

checkAcademy();
