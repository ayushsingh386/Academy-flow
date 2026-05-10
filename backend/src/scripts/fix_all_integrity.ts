
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

const ACADEMY_ID = '00000000-0000-0000-0000-000000000000';
const USERS_TO_FIX = [
  'ac23069d-b35c-4cee-996e-9d2413da59ad', // imperialchessworld@gmail.com
  'ec5104fb-907a-4c9c-848d-0358a056abe9', // imperialchessworld.@gmail.com
  '3e94c77f-56dd-4c40-89a1-b5a61cda4a32'  // pencil.killer11@gmail.com
];

async function run() {
  console.log('Fixing integrity for Imperial Chess World...');

  // 1. Update Academy Owner to the most likely correct one (no dot)
  const { error: acError } = await supabase
    .from('academies')
    .update({ owner_user_id: 'ac23069d-b35c-4cee-996e-9d2413da59ad' })
    .eq('id', ACADEMY_ID);
  
  if (acError) console.error('Error updating academy owner:', acError);
  else console.log('Updated academy owner to imperialchessworld@gmail.com');

  // 2. Update metadata for all relevant users
  for (const userId of USERS_TO_FIX) {
    const { data: user, error: fetchError } = await supabase.auth.admin.getUserById(userId);
    if (fetchError || !user) {
      console.error(`Error fetching user ${userId}:`, fetchError);
      continue;
    }

    const { error: updateError } = await supabase.auth.admin.updateUserById(userId, {
      user_metadata: {
        ...user.user.user_metadata,
        academy_id: ACADEMY_ID,
        role: 'Owner'
      },
      app_metadata: {
        ...user.user.app_metadata,
        academy_id: ACADEMY_ID,
        role: 'Owner'
      }
    });

    if (updateError) console.error(`Error updating metadata for ${userId}:`, updateError);
    else console.log(`Updated metadata for user ${user.user.email}`);
  }

  console.log('Integrity fix complete.');
}

run();
