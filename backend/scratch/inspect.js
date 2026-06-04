const { supabase } = require('../dist/config/supabase');

async function run() {
  try {
    const coachId = '5ebfe0f0-16eb-401a-b7e4-829eab67c974'; // pradip suthar
    console.log(`Inspecting coach pradip suthar (${coachId})`);

    const { data: availability } = await supabase
      .from('coach_availability')
      .select('*')
      .eq('coach_id', coachId);
    
    const { data: batches } = await supabase
      .from('batches')
      .select('*')
      .eq('coach_id', coachId);

    const { data: demos } = await supabase
      .from('demos')
      .select('*')
      .eq('coach_id', coachId)
      .eq('status', 'SCHEDULED');

    console.log('\nBatches:');
    batches.forEach(b => console.log(`- ${b.name}: ${b.time_slot} on ${JSON.stringify(b.days)}`));

    console.log('\nDemos:');
    demos.forEach(d => console.log(`- Demo at ${d.demo_time}`));

    console.log('\nAvailability grid:');
    availability.forEach(a => console.log(`- Day ${a.day_of_week}: ${a.start_time} to ${a.end_time} (is_available: ${a.is_available}, is_class: ${a.is_class})`));

    // Suggestions generation simulation
    console.log('\nSimulating suggestions generation:');
    const activeAvails = availability.filter(s => s.is_available && !s.is_class);
    const suggestions = [];
    let baseTime = new Date();
    // Round to next hour/half hour
    if (baseTime.getMinutes() < 30) {
      baseTime.setMinutes(30, 0, 0);
    } else {
      baseTime.setHours(baseTime.getHours() + 1);
      baseTime.setMinutes(0, 0, 0);
    }

    for (let i = 0; i < 336 && suggestions.length < 5; i++) {
      const checkDate = new Date(baseTime.getTime() + i * 30 * 60000);
      const day = checkDate.getDay();
      const tStr = checkDate.toTimeString().slice(0, 5);
      const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day];

      // Check manual availability - grid is source of truth
      const isManualAvail = (activeAvails || []).some(s => {
        const start = (s.start_time || '').slice(0, 5);
        const end = (s.end_time || '').slice(0, 5);
        return s.day_of_week === day && start <= tStr && end > tStr;
      });
      if (!isManualAvail) continue;

      // Check batches
      const hasBatch = (batches || []).some(b => {
        const isDayMatch = b.days?.includes(dayName) || (typeof b.time_slot === 'string' && b.time_slot.includes(dayName.slice(0, 3)));
        if (!isDayMatch) return false;
        const match = (b.time_slot || '').toLowerCase().match(/(\d{1,2}):(\d{2})\s*(am|pm)/);
        if (match) {
          let bH = parseInt(match[1], 10);
          if (match[3] === 'pm' && bH < 12) bH += 12;
          if (match[3] === 'am' && bH === 12) bH = 0;
          
          const checkMins = checkDate.getHours() * 60 + checkDate.getMinutes();
          const batchMins = bH * 60 + parseInt(match[2], 10);
          const diff = Math.abs(checkMins - batchMins);
          return diff < 60; // 1 hour buffer
        }
        return false;
      });
      if (hasBatch) continue;

      // Check demos
      const hasDemo = (demos || []).some(d => {
        const dDate = new Date(d.demo_time);
        const checkMins = checkDate.getTime();
        const demoMins = dDate.getTime();
        const diff = Math.abs(checkMins - demoMins);
        return diff < 30 * 60000; // 30 min buffer
      });
      if (hasDemo) continue;

      suggestions.push({
        iso: checkDate.toISOString(),
        local: checkDate.toLocaleString(),
        dayName,
        time: tStr
      });
    }

    console.log('\nSuggestions:');
    console.log(JSON.stringify(suggestions, null, 2));

  } catch (err) {
    console.error('Error:', err);
  }
}

run();
