import express, { Response, NextFunction } from 'express';
import { trackActivity } from './activities';
import { triggerNewLeadWhatsApp } from '../utils/whatsapp';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { requirePlanLimit } from '../middleware/subscription';
import { requireRole } from '../middleware/require-role';
import { sendSuccess, sendError } from '../utils/response';
import multer from 'multer';
import * as pdfParseModule from 'pdf-parse';
// pdf-parse is a CJS module; access .default at runtime, cast to callable for TS
const pdf = ((pdfParseModule as unknown as { default: (buf: Buffer) => Promise<{ text: string }> }).default
  || (pdfParseModule as unknown as (buf: Buffer) => Promise<{ text: string }>));
import { callGemini, truncateText } from '../utils/gemini';
import { z } from 'zod';
import { AutomationService } from '../services/automation-service';
import { supabase as serviceSupabase } from '../config/supabase';
import { cacheMiddleware, clearCache } from '../utils/cache';

const router = express.Router();
// AutomationService is now instantiated per request to ensure correct Supabase client/tenant context

// ── VALIDATION SCHEMAS ──
const LeadSchema = z.object({
  parent_name: z.string().min(2).max(100),
  student_name: z.string().min(2).max(100),
  phone: z.string().regex(/^\+?[\d\s\-().]{7,20}$/, 'Invalid phone format'),
  email: z.string().email().or(z.literal('')).optional().nullable(),
  source: z.string().max(50).optional(),
  assigned_coach_id: z.string().uuid().nullable().optional(),
  student_age: z.number().int().min(3).max(100).optional().nullable(),
  student_level: z.string().optional().nullable(),
  country: z.string().max(60).optional().default('India'),
  timezone: z.string().max(60).optional().default('Asia/Kolkata'),
});

const BulkLeadSchema = z.object({
  leads: z.array(z.object({
    student_name: z.string().min(2).max(100).optional(),
    studentName: z.string().min(2).max(100).optional(),
    parent_name: z.string().min(2).max(100).optional(),
    parentName: z.string().min(2).max(100).optional(),
    phone: z.union([z.string(), z.number()]).optional(),
    email: z.string().email().or(z.literal('')).optional().nullable(),
    source: z.string().max(50).optional(),
    age: z.union([z.string(), z.number()]).optional().nullable(),
    student_age: z.union([z.string(), z.number()]).optional().nullable(),
    studentAge: z.union([z.string(), z.number()]).optional().nullable(),
    level: z.string().optional().nullable(),
    student_level: z.string().optional().nullable(),
    studentLevel: z.string().optional().nullable(),
    country: z.string().optional().nullable(),
    timezone: z.string().optional().nullable(),
  })).min(1, 'At least one lead is required'),
});

const LeadUpdateSchema = z.object({
  parent_name: z.string().min(2).max(100).optional(),
  student_name: z.string().min(2).max(100).optional(),
  phone: z.string().regex(/^\+?[\d\s\-().]{7,20}$/, 'Invalid phone format').optional(),
  email: z.string().email().or(z.literal('')).optional().nullable(),
  source: z.string().max(50).optional(),
  assigned_coach_id: z.string().uuid().nullable().optional(),
  stage: z.string().optional(),
  next_follow_up_at: z.string().datetime().optional().nullable(),
  follow_up_note: z.string().optional().nullable(),
  follow_up_status: z.string().optional(),
  lead_status: z.string().optional(),
  student_age: z.number().int().min(3).max(100).optional().nullable(),
  student_level: z.string().optional().nullable(),
  country: z.string().max(60).optional(),
  timezone: z.string().max(60).optional(),
});



// Configure Multer with security filters
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'));
    }
  }
});

// Scrape leads from PDF
router.post('/scrape-pdf', requireAuth, (req: AuthRequest, res: Response, next: NextFunction) => {
  upload.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      return sendError(res, `Upload error: ${err.message}`, 400);
    } else if (err) {
      return sendError(res, err.message, 400);
    }
    next();
  });
}, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file) return sendError(res, "No PDF file uploaded", 400);

    const dataBuffer = req.file.buffer;
    const extraction = await pdf(dataBuffer);
    const text = extraction.text;

    try {
      const truncatedText = truncateText(text, 15000); 
      const prompt = `
        You are an AI lead extractor. Extract the lead details from the following PDF text.
        Return ONLY a JSON object with the following structure:
        {
          "student_name": "...",
          "parent_name": "...",
          "email": "...",
          "phone": "...",
          "confidence": 0.95
        }
        
        PDF Text:
        ${truncatedText}
      `;

      const responseText = await callGemini(prompt);
      const cleanedText = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
      
      const parsedData = JSON.parse(cleanedText);

      const extractedData = {
        student_name: parsedData.student_name || 'Extracted Lead',
        parent_name: parsedData.parent_name || 'Extracted Lead',
        email: parsedData.email || '',
        phone: parsedData.phone || '',
        source: 'AI PDF Scraped',
        confidence: parsedData.confidence || 0.8,
        raw_text_preview: text.substring(0, 500)
      };

      sendSuccess(res, extractedData, 'Lead data extracted from PDF successfully using AI');
    } catch (aiError: unknown) {
      console.error('[Gemini API Error]', aiError);
      sendError(res, 'We could not analyze this PDF right now. Please try again later.', 500);
    }
  } catch (err: unknown) {
    console.error('[PDF Scrape Error]', err);
    sendError(res, 'Unable to read the uploaded PDF file. Make sure it is a valid document.', 500);
  }
});

// Sync leads from Google Sheet
router.post('/sync-sheet', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const SHEET_URL = 'https://docs.google.com/spreadsheets/d/1ifZU4wmCv5fELNqDvCptRlXqhuWWn7BZMdsHvB0T00E/export?format=csv&gid=685021030';
    
    const response = await fetch(SHEET_URL);
    if (!response.ok) throw new Error(`Failed to fetch sheet: ${response.statusText}`);
    const text = await response.text();

    const lines = text.split(/\r?\n/);
    if (lines.length < 2) return sendSuccess(res, [], 'No leads found');

    const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/"/g, ''));
    
    const results = lines.slice(1).filter(l => l.trim()).map(line => {
      // Split ignoring commas in quotes
      const values = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(v => v.trim().replace(/^"|"$/g, ''));
      const lead: Record<string, string> = {};
      headers.forEach((header, index) => {
        lead[header] = values[index];
      });
      return lead;
    });

    const validResults = results.filter(r => r["student's_name_"] && r["phone_number"]);
    if (validResults.length === 0) return sendSuccess(res, [], 'No valid leads found in sheet');

    // Get existing phones to avoid duplicates
    const { data: existingLeads } = await req.supabase!
      .from('leads')
      .select('phone')
      .eq('academy_id', academyId);
    
    const existingPhones = new Set((existingLeads || []).map(l => (l.phone || '').replace(/\D/g, '')));

    const leadsToInsert = [];
    
    for (const r of validResults) {
      const rawPhone = String(r["phone_number"]).replace('p:', '').replace('+', '').trim();
      const cleanPhone = rawPhone.replace(/\D/g, '');
      
      if (cleanPhone && !existingPhones.has(cleanPhone)) {
        const ageRaw = r["student_age_"];
        const ageMatch = ageRaw ? String(ageRaw).match(/\d+/) : null;
        const age = ageMatch ? parseInt(ageMatch[0]) : null;

        leadsToInsert.push({
          student_name: r["student's_name_"] || 'Unknown',
          parent_name: r["full_name"] || r["student's_name_"] || 'Unknown',
          phone: `+${cleanPhone}`,
          email: r["email"] || '',
          source: 'Google Sheets',
          student_age: age,
          student_level: r["what_is_your_child’s_current_chess_level?"] || null,
          academy_id: academyId,
          stage: 'NEW'
        });
        existingPhones.add(cleanPhone); // Prevent duplicates within same sheet
      }
    }

    if (leadsToInsert.length === 0) {
      return sendSuccess(res, [], 'No new leads to sync');
    }

    const { data, error } = await req.supabase!
      .from('leads')
      .insert(leadsToInsert)
      .select();

    if (error) throw error;

    if (data && data.length > 0) {
      data.forEach(l => {
        triggerNewLeadWhatsApp(l.id).catch((e: Error) => console.error('[Bulk Automation Error]', e.message));
      });
      await clearCache(academyId as string, '/api/leads');
    }

    sendSuccess(res, data, `${data.length} new leads synced successfully`, 201);
  } catch (err: unknown) {
    console.error('[Sync Sheet Error]', err);
    sendError(res, 'We encountered an issue syncing leads from the sheet. Please try again.', 500);
  }
});

// Get all leads (Tenant isolated via RLS)
router.get('/', requireAuth, cacheMiddleware(300), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { data: leads, error } = await req.supabase!
      .from('leads')
      .select('*, assigned_coach:coaches!assigned_coach_id(name), assigned_sales:coaches!assigned_sales_id(name), academy:academies(academy_name)')
      .eq('academy_id', academyId);

    if (error) throw error;

    // Map the results to maintain the expected frontend format if aliases were being used for renaming
    // Note: Supabase's alias syntax 'alias:column' might be failing in this environment.
    // The current select already uses aliases like 'assigned_coach:coaches!assigned_coach_id(name)', 
    // but if that fails, we can simplify to '*, coaches!assigned_coach_id(name)' and map manually.
    // Let's keep the join aliases for now as they are standard, but if the error persists, I'll simplify further.
    
    sendSuccess(res, leads, 'Leads retrieved successfully');
  } catch (err: unknown) {
    console.error('[Leads GET Error]', err);
    sendError(res, 'Unable to load leads at this moment. Please refresh the page.', 500);
  }
});

// Get a single lead (Tenant isolated via RLS)
router.get('/:id', requireAuth, cacheMiddleware(300), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    if (!id || id === 'undefined') return sendError(res, "Invalid Lead ID provided", 400);

    const { data: lead, error } = await req.supabase!
      .from('leads')
      .select('*, academies(*)')
      .match({ id, academy_id: academyId })
      .single();

    if (error) throw error;
    if (!lead) return sendError(res, 'Lead not found or access denied', 404);
    
    sendSuccess(res, lead, 'Lead details retrieved');
  } catch (err: unknown) {
    console.error('[Lead GET Error]', err);
    const status = (err as any)?.code === 'PGRST116' ? 404 : 500;
    sendError(res, status === 404 ? 'Lead not found.' : ((err as any)?.message || 'Unable to load lead details.'), status);
  }
});

// Create a new lead (Validated + RLS)
router.post('/', requireAuth, requireRole('SALES'), requirePlanLimit('leads'), async (req: AuthRequest, res: Response) => {
  try {
    const validation = LeadSchema.safeParse(req.body);
    if (!validation.success) {
      return sendError(res, validation.error.issues[0].message, 400);
    }

    const { 
      parent_name, student_name, phone, 
      email, source, assigned_coach_id,
      student_age, student_level,
      country, timezone
    } = validation.data;

    const academyId = req.academyId;
    let finalCoachId = assigned_coach_id;

    // ── AUTO ASSIGNMENT LOGIC ──
    if (!finalCoachId) {
      try {
        // Find all active coaches for this academy
        const { data: staff, error: staffError } = await req.supabase!
          .from('coaches')
          .select('id')
          .eq('academy_id', academyId)
          .eq('is_frozen', false);

        if (!staffError && staff && staff.length > 0) {
          // Find coach with fewest active leads
          const { data: counts, error: countError } = await req.supabase!
            .from('leads')
            .select('assigned_coach_id')
            .eq('academy_id', academyId)
            .eq('lead_status', 'active');

          if (!countError && counts) {
            const coachCounts: Record<string, number> = {};
            staff.forEach(s => coachCounts[s.id] = 0);
            counts.forEach(l => {
              if (l.assigned_coach_id && coachCounts[l.assigned_coach_id] !== undefined) {
                coachCounts[l.assigned_coach_id]++;
              }
            });

            // Pick coach with minimum count
            finalCoachId = Object.entries(coachCounts).sort((a, b) => a[1] - b[1])[0][0];
          } else {
            // Fallback to random if count fails
            finalCoachId = staff[Math.floor(Math.random() * staff.length)].id;
          }
        }
      } catch (assignError) {
        console.error('[Auto Assignment Error]', assignError);
      }
    }

    const { data, error } = await req.supabase!
      .from('leads')
      .insert([{ 
          parent_name, student_name, phone, 
          email, source, assigned_coach_id: finalCoachId, 
          student_age, student_level,
          country, timezone,
          academy_id: academyId 
      }])
      .select()
      .single();

    if (error) throw error;

    const automationService = new AutomationService(req.supabase!);
    await automationService.trigger(academyId as string, 'lead_created', data.id, {
      lead: data,
      description: `New lead created from ${source || 'direct'}`
    });

    triggerNewLeadWhatsApp(data.id).catch(err => {
      console.error('[Automation Error] Lead WhatsApp trigger failed:', err.message);
    });

    await clearCache(academyId as string, '/api/leads');
    sendSuccess(res, data, 'Lead created successfully', 201);
  } catch (err: unknown) {
    console.error('[Create Lead Error]', err);
    sendError(res, 'We could not save the new lead. Please ensure all details are correct and try again.', 500);
  }
});

// Bulk create leads (Import feature)
router.post('/bulk', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const validation = BulkLeadSchema.safeParse(req.body);
    if (!validation.success) {
      return sendError(res, validation.error.issues[0].message, 400);
    }

    const { leads } = validation.data;
    const { academyId } = req;

    const mappedLeads = leads.map(l => {
      const ageRaw = l.age || l.student_age || l.studentAge;
      const age = (ageRaw !== undefined && ageRaw !== null && !isNaN(Number(ageRaw))) ? Number(ageRaw) : null;
      
      return {
        student_name: l.studentName || l.student_name || 'Imported Student',
        parent_name: l.parentName || l.parent_name || 'Imported Parent',
        phone: l.phone ? String(l.phone) : '',
        email: l.email || '',
        source: l.source || 'Imported',
        student_age: age,
        student_level: l.level || l.student_level || l.studentLevel || null,
        country: l.country || 'India',
        timezone: l.timezone || 'Asia/Kolkata',
        academy_id: academyId
      };
    });

    const { data, error } = await req.supabase!
      .from('leads')
      .insert(mappedLeads)
      .select();

    if (error) throw error;

    if (data && data.length > 0) {
      data.forEach(l => {
        triggerNewLeadWhatsApp(l.id).catch((e: Error) => console.error('[Bulk Automation Error]', e.message));
      });
      await clearCache(academyId as string, '/api/leads');
    }

    sendSuccess(res, data, `${data.length} leads imported successfully`, 201);
  } catch (err: unknown) {
    console.error('[Bulk Import Error]', err);
    sendError(res, 'Failed to import leads. Please verify the format and try again.', 500);
  }
});


// Update a lead (Whitelist updates + RLS)
const updateLead = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    if (!id || id === 'undefined') return sendError(res, "Invalid Lead ID provided", 400);

    const validation = LeadUpdateSchema.safeParse(req.body);
    if (!validation.success) {
      return sendError(res, validation.error.issues[0].message, 400);
    }

    const sanitizedUpdates = validation.data;

    if (Object.keys(sanitizedUpdates).length === 0) {
      return sendError(res, 'No valid update fields provided', 400);
    }

    if (sanitizedUpdates.stage) {
      const automationService = new AutomationService(req.supabase!);
      await automationService.trigger(academyId as string, 'stage_changed', id as string, {
        lead: { stage: sanitizedUpdates.stage },
        description: `Stage changed to ${sanitizedUpdates.stage}`
      });

      await trackActivity(serviceSupabase, academyId as string, id as string, 'STAGE_CHANGE', `Lead stage changed to ${sanitizedUpdates.stage}`, req.user?.id);
      (sanitizedUpdates as any).last_contacted_at = new Date().toISOString();
      (sanitizedUpdates as any).last_interaction_at = new Date().toISOString();
      
      if (sanitizedUpdates.stage === 'LOST') {
        await serviceSupabase.from('follow_ups')
          .update({ status: 'skipped', notes: 'Auto-cancelled: Lead marked as LOST' })
          .match({ lead_id: id, academy_id: academyId })
          .in('status', ['pending', 'overdue']);
      }
    }

    const { data: lead, error } = await req.supabase!
      .from('leads')
      .update(sanitizedUpdates)
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    if (!lead) return sendError(res, 'Lead not found or access denied', 404);

    await clearCache(academyId as string, '/api/leads');
    sendSuccess(res, lead, 'Lead updated successfully');
  } catch (err: any) {
    console.error('[Lead Update Error]', err);
    sendError(res, 'Unable to update the lead details right now. Please try again.', 500);
  }
};


router.patch('/:id', requireAuth, requireRole('SALES'), updateLead);
router.put('/:id', requireAuth, requireRole('SALES'), updateLead);

// ─── SCHEDULE CALLBACK ───
router.post('/:id/callback', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { callbackDate, note } = req.body;
    const { academyId } = req;

    if (!callbackDate) return sendError(res, 'callbackDate is required', 400);
    const cbDate = new Date(callbackDate);
    if (isNaN(cbDate.getTime())) return sendError(res, 'Invalid date format', 400);

    const { data: lead, error } = await req.supabase!
      .from('leads')
      .update({
        next_follow_up_at: cbDate.toISOString(),
        follow_up_note: note || null,
        follow_up_status: 'on_time'
      })
      .match({ id, academy_id: academyId })
      .select('*, assigned_coach:coaches!assigned_coach_id(name), academy:academies(academy_name)')
      .single();

    if (error) throw error;
    if (!lead) return sendError(res, 'Lead not found', 404);

    await serviceSupabase.from('tasks').insert([{
      academy_id: academyId,
      title: `Callback: ${lead.student_name}`,
      description: `Scheduled callback with ${lead.parent_name} for ${lead.student_name}. ${note ? 'Note: ' + note : ''}`,
      due_date: cbDate.toISOString(),
      lead_id: id
    }]);

    await trackActivity(serviceSupabase, academyId as string, id as string, 'CALLBACK_SCHEDULED', `Callback scheduled for ${cbDate.toLocaleString('en-IN')}. ${note || ''}`, req.user?.id);
    
    await clearCache(academyId as string, '/api/leads');
    sendSuccess(res, lead, 'Callback scheduled successfully');
  } catch (err: unknown) {
    console.error('[Schedule Callback Error]', err);
    sendError(res, 'Failed to schedule the callback. Please try again.', 500);
  }
});

// ─── MARK AS LOST ───
router.post('/:id/mark-lost', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    const { academyId } = req;

    const { data: lead, error } = await req.supabase!
      .from('leads')
      .update({
        stage: 'LOST',
        lead_status: 'inactive',
        follow_up_note: reason || 'Marked as lost'
      })
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    if (!lead) return sendError(res, 'Lead not found', 404);

    await serviceSupabase.from('follow_ups')
      .update({ status: 'skipped', notes: 'Auto-cancelled: Lead marked as LOST' })
      .match({ lead_id: id, academy_id: academyId })
      .in('status', ['pending', 'overdue']);

    await trackActivity(serviceSupabase, academyId as string, id as string, 'STAGE_CHANGE', `Lead marked as LOST. Reason: ${reason || 'Not specified'}`, req.user?.id);
    await clearCache(academyId as string, '/api/leads');
    sendSuccess(res, lead, 'Lead marked as lost');
  } catch (err: unknown) {
    console.error('[Mark Lost Error]', err);
    sendError(res, 'Could not update lead status. Please try again.', 500);
  }
});

// ─── LOG CALL OUTCOME ───
router.post('/:id/call-outcome', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { outcome, notes } = req.body;
    const { academyId } = req;

    if (!outcome) return sendError(res, 'Outcome is required', 400);

    const updateData: any = {
      last_contacted_at: new Date().toISOString(),
      follow_up_note: notes || null,
      call_outcome: outcome
    };

    if (outcome === 'DEMO_SCHEDULED') {
      updateData.stage = 'DEMO_SCHEDULED';
    } else if (outcome === 'CALL_NOT_RECEIVED') {
      updateData.follow_up_status = 'missed';
    }

    const { data, error } = await req.supabase!
      .from('leads')
      .update(updateData)
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) {
      console.error('[Call Outcome DB Error]', error);
      throw error;
    }
    
    if (!data) return sendError(res, 'Lead not found', 404);

    await trackActivity(serviceSupabase, academyId as string, id as string, 'CALL_LOGGED', `Call Outcome: ${outcome}. ${notes || ''}`, req.user?.id);
    await clearCache(academyId as string, '/api/leads');
    sendSuccess(res, data, 'Call outcome logged');
  } catch (err: unknown) {
    console.error('[Call Outcome Route Error]', err);
    sendError(res, 'Failed to log the call outcome. Please try again.', 500);
  }
});

// ─── MARK NOT INTERESTED ───
router.post('/:id/mark-not-interested', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { reason, notes, re_engage_after } = req.body;
    const { academyId } = req;

    const { data, error } = await req.supabase!
      .from('leads')
      .update({
        stage: 'LOST',
        lead_status: 'inactive',
        follow_up_note: `Not Interested: ${reason}. ${notes || ''}`,
        next_follow_up_at: re_engage_after || null
      })
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    if (!data) return sendError(res, 'Lead not found', 404);

    await trackActivity(serviceSupabase, academyId as string, id as string, 'STAGE_CHANGE', `Lead marked as NOT INTERESTED. Reason: ${reason}. ${notes || ''}`, req.user?.id);
    await clearCache(academyId as string, '/api/leads');
    sendSuccess(res, data, 'Lead marked as not interested');
  } catch (err: unknown) {
    console.error('[Not Interested Error]', err);
    sendError(res, 'Failed to update lead status. Please try again.', 500);
  }
});

// ─── OTHER OPTIONS ───
router.post('/:id/other-options', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { competitor_notes, follow_up_after, re_contact_notes } = req.body;
    const { academyId } = req;

    const { data, error } = await req.supabase!
      .from('leads')
      .update({
        next_follow_up_at: follow_up_after || null,
        follow_up_note: `Exploring other options: ${competitor_notes}. ${re_contact_notes || ''}`,
        lead_status: 'cold'
      })
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    if (!data) return sendError(res, 'Lead not found', 404);

    await trackActivity(serviceSupabase, academyId as string, id as string, 'FOLLOW_UP_SCHEDULED', `Lead exploring other options (${competitor_notes}). Follow-up set for ${follow_up_after || 'none'}`, req.user?.id);
    await clearCache(academyId as string, '/api/leads');
    sendSuccess(res, data, 'Other options logged');
  } catch (err: unknown) {
    console.error('[Other Options Error]', err);
    sendError(res, 'Failed to save notes. Please try again.', 500);
  }
});

router.post('/:id/whatsapp', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { message } = req.body;
    const { academyId } = req;

    if (!message) return sendError(res, 'Message is required', 400);

    const { data: lead, error } = await req.supabase!
      .from('leads')
      .select('phone, student_name, parent_name')
      .match({ id, academy_id: academyId })
      .single();

    if (error || !lead) return sendError(res, 'Lead not found', 404);

    const { sendWhatsAppMessage } = await import('../utils/whatsapp');
    const result = await sendWhatsAppMessage(lead.phone, message);

    if (!result.success) {
      return sendError(res, result.error || 'Failed to send WhatsApp message', 400);
    }

    await serviceSupabase.from('leads').update({ last_contacted_at: new Date().toISOString() }).match({ id, academy_id: academyId });
    await trackActivity(serviceSupabase, academyId as string, id as string, 'WHATSAPP_SENT', `Manual WhatsApp sent: ${message.substring(0, 100)}...`, req.user?.id);

    await clearCache(academyId as string, '/api/leads');
    sendSuccess(res, result, 'WhatsApp sent successfully');
  } catch (err: unknown) {
    console.error('[WhatsApp Error]', err);
    sendError(res, 'Failed to send WhatsApp message. Please try again later.', 500);
  }
});


export default router;

