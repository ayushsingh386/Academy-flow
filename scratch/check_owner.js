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
    .select('id, academy_name')
    .eq('owner_user_id', ownerId)
    .maybeSingle();
  
  if (error) console.error(error);
  console.log(`Academy for owner ${ownerId}:`, academy || 'None');
}

checkAcademy('006b65a9-6b8d-4530-9148-ca315f3ad008');
