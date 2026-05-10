import { supabase } from '../config/supabase';

async function fixIntegrity() {
  const academyId = '00000000-0000-0000-0000-000000000000';
  const ownerUserId = 'ec5104fb-907a-4c9c-848d-0358a056abe9';
  
  console.log('Fixing Academy owner...');
  const { error: academyUpdateError } = await supabase
    .from('academies')
    .update({ owner_user_id: ownerUserId })
    .eq('id', academyId);
    
  if (academyUpdateError) {
    console.error('Error updating academy owner:', academyUpdateError.message);
  } else {
    console.log('Academy owner updated successfully.');
  }
  
  console.log('Updating user metadata...');
  const { error: userUpdateError } = await supabase.auth.admin.updateUserById(
    ownerUserId,
    { 
      user_metadata: { academy_id: academyId, role: 'Owner' },
      app_metadata: { academy_id: academyId, role: 'Owner' }
    }
  );
  
  if (userUpdateError) {
    console.error('Error updating user metadata:', userUpdateError.message);
  } else {
    console.log('User metadata updated successfully.');
  }
}

fixIntegrity();
