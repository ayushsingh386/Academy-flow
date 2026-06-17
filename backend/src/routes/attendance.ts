import { Router, Response } from 'express';
import { AuthRequest, requireAuth, requireRole } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';
import ExcelJS from 'exceljs';
import { SupabaseClient } from '@supabase/supabase-js';

const router = Router();

router.get('/export', requireAuth, async (req: AuthRequest, res: Response) => {
  const { academyId } = req;
  const { batch_id, start_date, end_date } = req.query;
  try {
    let query = req.supabase!
      .from('attendance')
      .select(`
        id,
        status,
        date,
        marked_at,
        students (name, parent_name, phone),
        batches (name)
      `)
      .eq('academy_id', academyId);

    if (batch_id) {
      query = query.eq('batch_id', batch_id as string);
    }

    if (start_date) {
      query = query.gte('date', start_date as string);
    }
    if (end_date) {
      query = query.lte('date', end_date as string);
    }

    const { data: attendanceData, error } = await query.order('date', { ascending: false });

    if (error) {
      console.error('[Attendance Export] Supabase Error:', error);
      throw error;
    }

    const workbook = new ExcelJS.Workbook();
    
    // Group records by month for separate worksheets
    const groupedByMonth: Record<string, any[]> = {};
    (attendanceData || []).forEach((row: any) => {
      if (!row.date) return;
      const date = new Date(row.date);
      if (isNaN(date.getTime())) return;

      const monthKey = date.toLocaleString('en-US', { month: 'long', year: 'numeric' });
      if (!groupedByMonth[monthKey]) groupedByMonth[monthKey] = [];
      groupedByMonth[monthKey].push(row);
    });

    const sortedMonths = Object.keys(groupedByMonth).sort((a, b) => {
      return new Date(b).getTime() - new Date(a).getTime();
    });

    if (sortedMonths.length === 0) {
      workbook.addWorksheet('No Data').addRow(['No attendance records found']);
    }

    sortedMonths.forEach(monthKey => {
      const safeSheetName = monthKey.replace(/[\\/?*[\]:]/g, '').substring(0, 31);
      const worksheet = workbook.addWorksheet(safeSheetName);
      
      worksheet.columns = [
        { header: 'Date', key: 'date', width: 15 },
        { header: 'Student Name', key: 'student_name', width: 25 },
        { header: 'Parent Name', key: 'parent_name', width: 25 },
        { header: 'Phone', key: 'phone', width: 15 },
        { header: 'Batch', key: 'batch_name', width: 20 },
        { header: 'Status', key: 'status', width: 12 },
        { header: 'Marked At', key: 'marked_at', width: 25 },
      ];

      const headerRow = worksheet.getRow(1);
      headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      headerRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E293B' }
      };

      groupedByMonth[monthKey].forEach((row: any) => {
        const student = Array.isArray(row.students) ? row.students[0] : row.students;
        const batch = Array.isArray(row.batches) ? row.batches[0] : row.batches;

        worksheet.addRow({
          date: row.date,
          student_name: student?.name || 'N/A',
          parent_name: student?.parent_name || 'N/A',
          phone: student?.phone || 'N/A',
          batch_name: batch?.name || 'N/A',
          status: row.status,
          marked_at: row.marked_at ? new Date(row.marked_at).toLocaleString() : 'N/A',
        });
      });

      worksheet.autoFilter = 'A1:G1';
      worksheet.views = [{ state: 'frozen', ySplit: 1 }];
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=' + `attendance_report_${new Date().toISOString().split('T')[0]}.xlsx`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (err: any) {
    console.error('[Attendance Export Error]', err);
    sendError(res, err.message, 500);
  }
});

// ── Helper: Increment session usage and check for exhaustion ──
async function incrementSessionUsage(supabase: SupabaseClient, studentId: string, academyId: string) {
  try {
    const { data: student, error: fetchErr } = await supabase
      .from('students')
      .select('id, name, total_sessions, sessions_used, parent_name, phone')
      .match({ id: studentId, academy_id: academyId })
      .single();

    if (fetchErr || !student) return;

    const newUsed = (student.sessions_used || 0) + 1;

    await supabase
      .from('students')
      .update({ sessions_used: newUsed })
      .match({ id: studentId, academy_id: academyId });

    if (student.total_sessions > 0 && newUsed >= student.total_sessions) {
      console.log(`[Session Alert] ${student.name} has exhausted their session package.`);
    } else if (student.total_sessions > 0 && (student.total_sessions - newUsed) <= 2) {
      console.log(`[Session Warning] ${student.name} has ${student.total_sessions - newUsed} sessions remaining.`);
    }
  } catch (e: any) {
    console.error('[Session Increment Error]', e.message);
  }
}

// ── Helper: Increment coach session count ──
async function incrementCoachSessions(supabase: SupabaseClient, batchId: string, date: string, academyId: string) {
  try {
    const { data: batch, error: batchErr } = await supabase
      .from('batches')
      .select('coach_id')
      .match({ id: batchId, academy_id: academyId })
      .single();

    if (batchErr || !batch?.coach_id) return;

    const { count, error: checkErr } = await supabase
      .from('attendance')
      .select('id', { count: 'exact', head: true })
      .match({ batch_id: batchId, date, academy_id: academyId, status: 'PRESENT' });

    if (checkErr) return;
    if (count !== null && count > 1) return;

    const { data: coach } = await supabase.from('coaches')
      .select('completed_sessions')
      .match({ id: batch.coach_id, academy_id: academyId })
      .single();

    const newCount = (coach?.completed_sessions || 0) + 1;
    
    await supabase.from('coaches')
      .update({ completed_sessions: newCount })
      .match({ id: batch.coach_id, academy_id: academyId });
    
    console.log(`[Coach Session] Incremented sessions for coach ${batch.coach_id} (Total: ${newCount})`);
  } catch (e: any) {
    console.error('[Coach Session Increment Error]', e.message);
  }
}

// ── Helper: Check Max 2 Sessions Per Week ──
async function checkMaxSessionsPerWeek(supabase: SupabaseClient, studentId: string, academyId: string, dateStr: string): Promise<boolean> {
  try {
    const d = new Date(dateStr);
    const dayOfWeek = d.getDay(); 
    const diffToMonday = d.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
    const startOfWeek = new Date(new Date(d).setDate(diffToMonday));
    const endOfWeek = new Date(new Date(startOfWeek).setDate(startOfWeek.getDate() + 6));
    
    const startStr = startOfWeek.toISOString().split('T')[0];
    const endStr = endOfWeek.toISOString().split('T')[0];

    const { data: weekAttendance } = await supabase
      .from('attendance')
      .select('id, date')
      .match({ student_id: studentId, academy_id: academyId, status: 'PRESENT' })
      .gte('date', startStr)
      .lte('date', endStr);
      
    if (!weekAttendance) return true;
    if (weekAttendance.some((a: any) => a.date === dateStr)) return true;
    
    return weekAttendance.length < 2;
  } catch {
    return true; 
  }
}

// GET All Attendance for academy
router.get('/all', requireAuth, async (req: AuthRequest, res: Response) => {
  const { academyId } = req;
  const { month, student_id } = req.query; 
  try {
    let query = req.supabase!
      .from('attendance')
      .select('id, status, date, batch_id, student_id')
      .eq('academy_id', academyId)
      .order('date', { ascending: false });

    if (student_id) {
      query = query.eq('student_id', student_id as string);
    }

    if (month && typeof month === 'string') {
      const parts = month.split('-');
      if (parts.length === 2) {
        const year = parseInt(parts[0]);
        const m = parseInt(parts[1]);
        const lastDay = new Date(year, m, 0).getDate();
        query = query.gte('date', `${month}-01`).lte('date', `${month}-${lastDay}`);
      }
    }

    const { data, error } = await query;

    if (error) throw error;
    sendSuccess(res, data, 'All attendance records retrieved');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});


// GET Attendance by Batch and Date
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  const { batch_id, date } = req.query;
  const { academyId } = req;

  if (!batch_id || !date) {
    return sendError(res, 'batch_id and date query parameters are required', 400);
  }

  try {
    const { data, error } = await req.supabase!
      .from('attendance')
      .select(`
        *,
        students (name)
      `)
      .match({ batch_id, date, academy_id: academyId });

    if (error) throw error;
    sendSuccess(res, data, 'Attendance retrieved successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// GET Attendance summary for a batch
router.get('/summary/:batchId', requireAuth, async (req: AuthRequest, res: Response) => {
  const { batchId } = req.params;
  const { academyId } = req;

  try {
    const { data: records, error } = await req.supabase!
      .from('attendance')
      .select('student_id, status')
      .match({ batch_id: batchId, academy_id: academyId });

    if (error) throw error;

    const summary: Record<string, { total: number; present: number }> = {};
    (records || []).forEach((r: any) => {
      if (!summary[r.student_id]) summary[r.student_id] = { total: 0, present: 0 };
      summary[r.student_id].total++;
      if (r.status === 'PRESENT') summary[r.student_id].present++;
    });

    const result = Object.entries(summary).map(([student_id, stats]) => ({
      student_id,
      total_sessions: stats.total,
      present: stats.present,
      percentage: stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 0
    }));

    sendSuccess(res, result, 'Attendance summary retrieved');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// MARK Attendance (Upsert)
router.post('/mark', requireAuth, requireRole(['Admin', 'Coach']), async (req: AuthRequest, res: Response) => {
  const { student_id, batch_id, date, status } = req.body;
  const { academyId } = req;

  if (!student_id || !batch_id || !date || !status) {
    return sendError(res, 'Missing required fields: student_id, batch_id, date, status', 400);
  }

  try {
    const upperStatus = status.toUpperCase();
    if (!['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'].includes(upperStatus)) {
        return sendError(res, 'Invalid status. Must be PRESENT, ABSENT, LATE, or EXCUSED', 400);
    }

    const { data: existing } = await req.supabase!
      .from('attendance')
      .select('id, status')
      .match({ student_id, batch_id, date, academy_id: academyId })
      .maybeSingle();

    if (upperStatus === 'PRESENT' && (!existing || existing.status !== 'PRESENT')) {
      const isAllowed = await checkMaxSessionsPerWeek(req.supabase!, student_id, academyId as string, date);
      if (!isAllowed) {
        return sendError(res, 'Student has already attended 2 regular classes this week. Further attendances must be marked as Extra Sessions.', 400);
      }
    }

    let data, error;
    if (existing) {
      const res = await req.supabase!.from('attendance').update({
        batch_id, 
        status: upperStatus,
        session_notes: req.body.session_notes || null,
        coach_remark: req.body.coach_remark || null
      })
      .match({ id: existing.id, academy_id: academyId })
      .select()
      .single();
      data = res.data; error = res.error;
    } else {
      const res = await req.supabase!.from('attendance').insert({
        student_id, batch_id, date, status: upperStatus, academy_id: academyId,
        marked_at: new Date().toISOString(),
        marked_by: req.user?.id,
        session_notes: req.body.session_notes || null,
        coach_remark: req.body.coach_remark || null
      }).select().single();
      data = res.data; error = res.error;
    }

    if (error) throw error;

    if (upperStatus === 'PRESENT' && (!existing || existing.status !== 'PRESENT')) {
      await incrementSessionUsage(req.supabase!, student_id, academyId as string);
      await incrementCoachSessions(req.supabase!, batch_id, date, academyId as string);
    }

    sendSuccess(res, data, 'Attendance marked successfully', 201);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// BATCH MARK Attendance
router.post('/batch-mark', requireAuth, requireRole(['Admin', 'Coach']), async (req: AuthRequest, res: Response) => {
  const { attendances, records } = req.body;  
  const { academyId } = req;
  const data_in = attendances || records;  

  if (!Array.isArray(data_in)) {
    return sendError(res, 'attendances (or records) must be an array', 400);
  }

  try {
    const processedData = [];
    for (const entry of data_in) {
      const record = {
        student_id: entry.student_id,
        batch_id: entry.batch_id,
        date: entry.date,
        status: entry.status.toUpperCase(),
        academy_id: academyId,
        marked_at: new Date().toISOString(),
        marked_by: req.user?.id,
        session_notes: entry.session_notes || null,
        coach_remark: entry.coach_remark || null
      };

      const { data: existing } = await req.supabase!
        .from('attendance')
        .select('id, status')
        .match({ student_id: record.student_id, date: record.date, academy_id: academyId })
        .maybeSingle();

      let data, error;
      if (existing) {
        const res = await req.supabase!.from('attendance')
          .update(record)
          .match({ id: existing.id, academy_id: academyId })
          .select()
          .single();
        data = res.data; error = res.error;
      } else {
        const res = await req.supabase!.from('attendance').insert(record).select().single();
        data = res.data; error = res.error;
      }

      if (error) throw error;
      processedData.push(data);

      // Post-marking logic
      if (record.status === 'PRESENT' && (!existing || existing.status !== 'PRESENT')) {
        const isAllowed = await checkMaxSessionsPerWeek(req.supabase!, record.student_id, academyId as string, record.date);
        if (isAllowed) {
          await incrementSessionUsage(req.supabase!, record.student_id, academyId as string);
          await incrementCoachSessions(req.supabase!, record.batch_id, record.date, academyId as string);
        }
      }
    }

    sendSuccess(res, processedData, 'Batch attendance marked successfully', 201);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// POST /attendance — simple per-cell upsert
router.post('/', requireAuth, requireRole(['Admin', 'Coach']), async (req: AuthRequest, res: Response) => {
  const { student_id, date, status, batch_id } = req.body;
  const { academyId } = req;

  if (!student_id || !date || !status) {
    return sendError(res, 'student_id, date, and status are required', 400);
  }

  const upperStatus = (status as string).toUpperCase();
  const validStatuses = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'];
  if (!validStatuses.includes(upperStatus)) {
    return sendError(res, `Invalid status. Must be one of: ${validStatuses.join(', ')}`, 400);
  }

  try {
    const { data: existing } = await req.supabase!
      .from('attendance')
      .select('id, status')
      .match({ student_id, date, academy_id: academyId })
      .maybeSingle();

    if (upperStatus === 'PRESENT' && (!existing || existing.status !== 'PRESENT')) {
      const isAllowed = await checkMaxSessionsPerWeek(req.supabase!, student_id, academyId as string, date);
      if (!isAllowed) {
        return sendError(res, 'Limit reached: Max 2 regular classes allowed per week. Please log as Extra Session.', 400);
      }
    }

    let finalBatchId = batch_id;
    if (!finalBatchId) {
      const { data: st } = await req.supabase!.from('students')
        .select('batch_id')
        .match({ id: student_id, academy_id: academyId })
        .single();
      if (st?.batch_id) finalBatchId = st.batch_id;
    }

    if (!finalBatchId) {
      return sendError(res, 'Student is not assigned to any batch. Please assign them to a batch first.', 400);
    }

    const record: Record<string, unknown> = {
      student_id,
      date,
      status: upperStatus,
      academy_id: academyId,
      batch_id: finalBatchId,
      marked_at: new Date().toISOString(),
      marked_by: req.user?.id,
      session_notes: req.body.session_notes || null,
      coach_remark: req.body.coach_remark || null
    };

    let data, error;
    if (existing) {
      const res = await req.supabase!.from('attendance')
        .update(record)
        .match({ id: existing.id, academy_id: academyId })
        .select()
        .single();
      data = res.data; error = res.error;
    } else {
      const res = await req.supabase!.from('attendance').insert(record).select().single();
      data = res.data; error = res.error;
    }

    if (error) throw error;

    if (upperStatus === 'PRESENT' && (!existing || existing.status !== 'PRESENT')) {
      await incrementSessionUsage(req.supabase!, student_id, academyId as string);
      await incrementCoachSessions(req.supabase!, finalBatchId, date, academyId as string);
    }

    sendSuccess(res, data, 'Attendance recorded', 201);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

export default router;


