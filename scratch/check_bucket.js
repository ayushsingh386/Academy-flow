
const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../backend/.env') });

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing env vars');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkBucket() {
  const { data, error } = await supabase.storage.getBucket('academy-assets');
  if (error) {
    console.error('Error fetching bucket:', error.message);
    if (error.message.includes('not found')) {
      console.log('Attempting to create bucket "academy-assets"...');
      const { data: createData, error: createError } = await supabase.storage.createBucket('academy-assets', {
        public: true,
        allowedMimeTypes: ['image/png', 'image/jpeg', 'image/gif', 'image/x-icon', 'image/svg+xml'],
        fileSizeLimit: 2 * 1024 * 1024
      });
      if (createError) {
        console.error('Failed to create bucket:', createError.message);
      } else {
        console.log('Bucket created successfully!');
      }
    }
  } else {
    console.log('Bucket "academy-assets" exists and is public:', data.public);
  }
}

checkBucket();
