const { supabase } = require('../dist/config/supabase');

async function run() {
  try {
    const { data, error } = await supabase
      .from('coach_absences')
      .select('*')
      .limit(1);
    
    if (error) throw error;
    console.log('Sample record:', data);
  } catch (err) {
    console.error('Error:', err);
  }
}

run();
