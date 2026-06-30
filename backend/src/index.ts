import express from 'express';
console.log("Triggering nodemon restart...");
import cors from 'cors';
import dotenv from 'dotenv';
import { tenantMiddleware } from './middleware/auth';
import { tenantGuard } from './middleware/tenant-guard';
import { apiLimiter, authLimiter as strictAuthLimiter, bulkLimiter } from './middleware/rate-limiters';
import academiesRouter from './routes/academies';
import leadsRouter from './routes/leads';
import studentsRouter from './routes/students';
import batchesRouter from './routes/batches';
import coachesRouter from './routes/coaches';
import demosRouter from './routes/demos';
import attendanceRouter from './routes/attendance';
import activitiesRouter from './routes/activities';
import tasksRouter from './routes/tasks';
import paymentsRouter from './routes/payments';
import alertsRouter from './routes/alerts';
import coachAvailabilityRouter from './routes/coach_availability';
import lichessRouter from './routes/lichess';
import subscriptionRouter from './routes/subscription';
import aiRouter from './routes/ai';
import swipeRouter from './routes/swipe';
import syllabusRouter from './routes/syllabus';
import fideRouter from './routes/fide';
import stripeRouter from './routes/stripe';
import whatsappRouter from './routes/whatsapp';
import assignmentsRouter from './routes/assignments';
import communicationsRouter from './routes/communications';
import attendanceSessionsRouter from './routes/attendance-sessions';
import automationRouter from './routes/automation';
import branchesRouter from './routes/branches';
import levelsRouter from './routes/levels';
import templatesRouter from './routes/templates';
// ── Phase 1-3 New Routes ──
import followUpsRouter from './routes/follow-ups';
import coachAbsencesRouter from './routes/coach-absences';
import emergencyLogsRouter from './routes/emergency-logs';
import extraSessionsRouter from './routes/extra-sessions';
import tournamentsRouter from './routes/tournaments';
import coachPaymentsRouter from './routes/coach-payments';
import chessAnalyticsRouter from './routes/chess-analytics';
import reportsRouter from './routes/reports';
import curriculumRouter from './routes/curriculum';
import schedulingRouter        from './routes/scheduling';
import demoSessionsRouter      from './routes/demoSessions';
import demoAnalyticsRouter     from './routes/demoAnalytics';
import { processReminders }    from './services/demoReminderService';
import { startAnalyticsCron }  from './services/coachAnalyticsService';
import { startAutomationProcessor } from './services/postDemoAutomationProcessor';
import webhookRouter from './routes/webhook';
import { initFeeRemindersCron } from './jobs/reminders';
import feeRemindersRouter from './routes/fee-reminders';

import { 
  initOverdueCheckCron, 
  initDemoReminderCron, 
  initLeadResponsivenessCron, 
  initNewLeadFollowUpCron, 
  initDailyDigestCron, 
  initCallbackReminderCron, 
  initFeeAlertCron, 
  initHomeworkAlertCron, 
  initExtraSessionReminderCron, 
  initMonthlyReportCron, 
  initSlotGenerationCron,
  initSpeedToLeadCron,
  initMonthlySessionGenerationCron
} from './cron';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { initPaymentCron } from './jobs/paymentCron';
import { setupAutomationJobs } from './jobs/automation-jobs';
import { startAutomationJobs } from './services/trialAutomationService';

import queriesRouter from './routes/queries';
import authRouter from './routes/auth';
import staffRouter from './routes/staff';
import saasRouter from './routes/saas';
import messagesRouter from './routes/messages';
import superAdminRouter from './routes/superAdmin';
import calendlyRouter from './routes/calendly';


dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

// ── PROXY CONFIGURATION (Required for Render/Cloud providers) ──
// This allows express-rate-limit to get the real user IP instead of Render's proxy IP
app.set('trust proxy', 1);

// ── ROOT LANDING ──
app.get('/', (req, res) => {
  res.send('AcademyFlow Backend is Live! Use /api for endpoints.');
});

// ── HEALTH CHECK (At the top to avoid middlewares) ──
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'AcademyFlow API is running' });
});

// ── CORS CONFIGURATION (Strict in Production) ──
const allowedOrigins = process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : ['http://localhost:5173', 'http://localhost:3000'];
app.use(cors({
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    if (!origin || allowedOrigins.indexOf(origin) !== -1 || process.env.NODE_ENV !== 'production') {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));

// ── SECURITY HEADERS (Helmet) ──
app.use(helmet({
  crossOriginResourcePolicy: false,
}));

app.use('/api/', apiLimiter);
app.use('/api/ai/', bulkLimiter);
app.use('/api/leads/scrape-pdf', bulkLimiter);
app.use('/api/leads/bulk', bulkLimiter);

app.use('/api/auth/unified-login', strictAuthLimiter);
app.use('/api/auth/staff-login', strictAuthLimiter);
// Pin limiter stays as is or can be moved
const pinLimiter = rateLimit({
  windowMs: 60 * 1000, 
  max: 5,
  message: { error: 'Too many check-in attempts.' }
});
app.use('/api/attendance-sessions/pin-checkin', pinLimiter);

// Raw body for Stripe and Razorpay webhooks (required for signature verification)
app.use('/api/stripe/webhook', express.raw({ type: 'application/json' }));
app.use('/api/webhook/razorpay', express.raw({ type: 'application/json' }));

// Limit JSON payload size to prevent LP-DoS attacks
app.use(express.json({ limit: '50kb' }));

// ── TENANT CONTEXT RESOLUTION ──
app.use('/api', tenantGuard); 

// Routes Registration
app.use('/api/academies', academiesRouter);
app.use('/api/leads', leadsRouter);
app.use('/api/activities', activitiesRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api/students', studentsRouter);
app.use('/api/batches', batchesRouter);
app.use('/api/coaches', coachesRouter);
app.use('/api/demos', demosRouter);
app.use('/api/attendance', attendanceRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/alerts', alertsRouter);
app.use('/api/coach-availability', coachAvailabilityRouter);
app.use('/api/lichess', lichessRouter);
app.use('/api/subscription', subscriptionRouter);
app.use('/api/ai', aiRouter);
app.use('/api/swipe', swipeRouter);
app.use('/api/syllabus', syllabusRouter);
app.use('/api/fide', fideRouter);
app.use('/api/stripe', stripeRouter);
app.use('/api/whatsapp', whatsappRouter);
app.use('/api/assignments', assignmentsRouter);
app.use('/api/communications', communicationsRouter);
app.use('/api/attendance-sessions', attendanceSessionsRouter);
app.use('/api/branches', branchesRouter);
app.use('/api/levels', levelsRouter);
app.use('/api/templates', templatesRouter);
app.use('/api/queries', queriesRouter);
app.use('/api/calendly', calendlyRouter);
app.use('/api/webhook', webhookRouter);
app.use('/api/cron/fee-reminders', feeRemindersRouter.cronRouter);
app.use('/api/admin/fee-reminders', feeRemindersRouter.adminRouter);

// Health check
app.get('/api/health-check', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/auth', authRouter);
app.use('/api/staff', staffRouter);
app.use('/api/saas', saasRouter);
app.use('/api/automation', automationRouter);
app.use('/api/superadmin', superAdminRouter);

// ── Phase 1-3 New Routes ──
app.use('/api/follow-ups', followUpsRouter);
app.use('/api/coach-absences', coachAbsencesRouter);
app.use('/api/emergency-logs', emergencyLogsRouter);
app.use('/api/extra-sessions', extraSessionsRouter);
app.use('/api/tournaments', tournamentsRouter);
app.use('/api/coach-payments', coachPaymentsRouter);
app.use('/api/chess-analytics', chessAnalyticsRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/curriculum', curriculumRouter);
app.use('/api/scheduling',         schedulingRouter);
app.use('/api/demo-sessions',      demoSessionsRouter);
app.use('/api/demo-analytics',     demoAnalyticsRouter);





// Initialization — All Cron Jobs
initOverdueCheckCron();
initDemoReminderCron();
initLeadResponsivenessCron();
initNewLeadFollowUpCron();
initSpeedToLeadCron();
initDailyDigestCron();
initCallbackReminderCron();
initPaymentCron();
initFeeAlertCron();
initHomeworkAlertCron();
initExtraSessionReminderCron();
initMonthlyReportCron();
initSlotGenerationCron();
initMonthlySessionGenerationCron();
startAnalyticsCron();
startAutomationProcessor();
setupAutomationJobs();
startAutomationJobs();
initFeeRemindersCron();

app.listen(Number(port), () => {
  console.log(`[server]: Server is running at http://localhost:${port}`);
});

// ── GLOBAL ERROR HANDLERS ──
process.on('unhandledRejection', (reason, promise) => {
  console.error('[Unhandled Rejection] at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('[Uncaught Exception]:', error);
  // Optional: Graceful shutdown if needed
  // process.exit(1); 
});
