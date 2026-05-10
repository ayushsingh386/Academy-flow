const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '..', 'backend', '.env') });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkSchema() {
  // Check coaches
  const { data: coaches, error: coachError } = await supabase.from('coaches').select('*').limit(1);
  console.log('--- Coach ---');
  console.log(coaches?.[0] || 'No coaches found');

  // Check students
  const { data: students, error: studentError } = await supabase.from('students').select('*').limit(1);
  console.log('--- Student ---');
  console.log(students?.[0] || 'No students found');
}

checkSchema();
