import { supabase } from '../src/config/supabase';

async function query() {
  console.log('Inserting a test attendance session for mon-tue batch...');
  const { data, error } = await supabase.from('attendance_sessions').insert({
    academy_id: '00000000-0000-0000-0000-000000000000',
    batch_id: '7acc44d9-5963-42fa-935e-a30196c39f07',
    coach_id: '5ebfe0f0-16eb-401a-b7e4-829eab67c974',
    topic: 'Session 1',
    session_pin: '123456',
    is_active: false,
    status: 'PENDING',
    started_at: '2026-06-16T17:00:00.000Z',
    expires_at: '2026-06-16T18:00:00.000Z'
  }).select();

  if (error) {
    console.error('Insert error:', error);
  } else {
    console.log('Inserted session:', data);
  }
}

query().catch(console.error);
