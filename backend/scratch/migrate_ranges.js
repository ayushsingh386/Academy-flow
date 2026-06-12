const { supabase } = require('../dist/config/supabase');

const parseTimeToMinutes = (timeStr) => {
  if (!timeStr) return 0;
  const parts = timeStr.split(':');
  return (parseInt(parts[0], 10) || 0) * 60 + (parseInt(parts[1], 10) || 0);
};

const formatMinutesToTime = (m) => {
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00`;
};

async function run() {
  try {
    const { data: availabilities, error } = await supabase
      .from('coach_availability')
      .select('*');
    
    if (error) throw error;
    
    console.log(`Found ${availabilities.length} availability records.`);
    
    let count = 0;
    for (const record of availabilities) {
      const startMins = parseTimeToMinutes(record.start_time);
      const endMins = parseTimeToMinutes(record.end_time);
      const diff = endMins - startMins;
      
      // If range is longer than 30 minutes, split it
      if (diff > 30) {
        console.log(`Splitting record ID ${record.id} for coach ${record.coach_id} on day ${record.day_of_week}: ${record.start_time} - ${record.end_time}`);
        
        // Delete original record
        const { error: delErr } = await supabase
          .from('coach_availability')
          .delete()
          .eq('id', record.id);
        if (delErr) throw delErr;
        
        // Generate and insert 30-minute slots
        const newSlots = [];
        for (let m = startMins; m < endMins; m += 30) {
          newSlots.push({
            coach_id: record.coach_id,
            academy_id: record.academy_id,
            day_of_week: record.day_of_week,
            start_time: formatMinutesToTime(m),
            end_time: formatMinutesToTime(m + 30),
            is_available: record.is_available,
            is_class: record.is_class
          });
        }
        
        const { error: insErr } = await supabase
          .from('coach_availability')
          .insert(newSlots);
        if (insErr) throw insErr;
        
        count++;
      }
    }
    
    console.log(`Migrated ${count} range records.`);
  } catch (err) {
    console.error('Error during migration:', err);
  }
}

run();
