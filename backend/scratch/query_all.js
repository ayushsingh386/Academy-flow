const { supabase } = require('../dist/config/supabase');

async function run() {
  try {
    const { data: coaches, error: cErr } = await supabase.from('coaches').select('*').eq('is_archived', false);
    if (cErr) throw cErr;
    
    for (const coach of coaches) {
      console.log(`\n===================================`);
      console.log(`Coach: ${coach.name} (${coach.id})`);
      console.log(`Database availability_status: ${coach.availability_status}`);
      console.log(`is_frozen: ${coach.is_frozen}`);
      
      const { data: availability } = await supabase
        .from('coach_availability')
        .select('*')
        .eq('coach_id', coach.id);
      
      console.log(`Availability count: ${availability.length}`);
      availability.forEach(a => {
        console.log(`  - Day ${a.day_of_week}: ${a.start_time} to ${a.end_time} (is_available: ${a.is_available}, is_class: ${a.is_class})`);
      });
    }
  } catch (err) {
    console.error('Error:', err);
  }
}

run();
