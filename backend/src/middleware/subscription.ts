import { Response, NextFunction } from 'express';
import { supabase } from '../config/supabase';
import { AuthRequest } from './auth';

// ─── Plan Definitions ──────────────────────────────────────────────────────────
export type PlanName = 'FREE' | 'STARTER' | 'GROWTH';

export interface PlanLimits {
  leads: number;
  students: number;
  coaches: number;
  whatsapp: number;
  lichess: boolean;
  ai: false | 'basic' | 'full';
  label: string;
  price_inr: number;
}

export const PLAN_LIMITS: Record<PlanName, PlanLimits> = {
  FREE: {
    label: 'Free',
    price_inr: 0,
    leads: Infinity,
    students: Infinity,
    coaches: Infinity,
    whatsapp: 10000,
    lichess: true,
    ai: 'full',
  },
  STARTER: {
    label: 'Starter',
    price_inr: 2000,
    leads: 200,
    students: 100,
    coaches: 5,
    whatsapp: 500,
    lichess: true,
    ai: 'basic',
  },
  GROWTH: {
    label: 'Growth',
    price_inr: 5000,
    leads: Infinity,
    students: Infinity,
    coaches: Infinity,
    whatsapp: 2000,
    lichess: true,
    ai: 'full',
  },
};

export type LimitFeature = 'leads' | 'students' | 'coaches' | 'whatsapp';
export type BooleanFeature = 'lichess' | 'ai';

// ─── Middleware: check numeric limit ──────────────────────────────────────────
export const requirePlanLimit = (feature: LimitFeature) => {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      let academyId = req.academyId || (req.user as any)?.user_metadata?.academy_id;
      if (!academyId || academyId === 'undefined' || academyId === 'null') {
        academyId = '00000000-0000-0000-0000-000000000000';
      }

      const { data: academy, error: academyError } = await supabase
        .from('academies')
        .select('subscription_plan, whatsapp_sent_this_month')
        .eq('id', academyId)
        .single();

      if (academyError || !academy) return res.status(400).json({ error: 'Academy metadata error' });

      const plan = (academy.subscription_plan || 'FREE') as PlanName;
      const planDef = PLAN_LIMITS[plan] || PLAN_LIMITS.FREE;
      const limit = planDef[feature] as number;

      let currentUsage = 0;
      if (feature === 'leads') {
        const { count } = await supabase.from('leads').select('*', { count: 'exact', head: true }).eq('academy_id', academyId);
        currentUsage = count || 0;
      } else if (feature === 'students') {
        const { count } = await supabase.from('students').select('*', { count: 'exact', head: true }).eq('academy_id', academyId);
        currentUsage = count || 0;
      } else if (feature === 'coaches') {
        const { count } = await supabase.from('coaches').select('*', { count: 'exact', head: true }).eq('academy_id', academyId);
        currentUsage = count || 0;
      } else if (feature === 'whatsapp') {
        currentUsage = academy.whatsapp_sent_this_month || 0;
      }

      if (Number.isFinite(limit) && currentUsage >= limit) {
        return res.status(403).json({
          error: 'Plan Limit Exceeded',
          message: `Your ${planDef.label} plan allows only ${limit} ${feature}. Upgrade to unlock more.`,
          plan,
          limit,
          current: currentUsage,
          upgrade_to: plan === 'FREE' ? 'STARTER' : 'GROWTH',
        });
      }

      next();
    } catch (err: any) {
      console.error('[Subscription Check Error]', err.message);
      res.status(500).json({ error: process.env.NODE_ENV === 'production' ? 'An internal error occurred.' : err.message });
    }
  };
};

// ─── Middleware: check boolean/feature flag ────────────────────────────────────
export const requireFeature = (feature: BooleanFeature) => {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      let academyId = req.academyId || (req.user as any)?.user_metadata?.academy_id;
      if (!academyId || academyId === 'undefined') academyId = '00000000-0000-0000-0000-000000000000';

      const { data: academy } = await supabase
        .from('academies')
        .select('subscription_plan')
        .eq('id', academyId)
        .single();

      const plan = (academy?.subscription_plan || 'FREE') as PlanName;
      const planDef = PLAN_LIMITS[plan] || PLAN_LIMITS.FREE;
      const allowed = planDef[feature];

      if (!allowed) {
        return res.status(403).json({
          error: 'Feature Not Available',
          message: `The "${feature}" feature requires a Starter plan or above.`,
          plan,
          upgrade_to: 'STARTER',
        });
      }
      next();
    } catch (err: any) {
      console.error('[Feature Check Error]', err.message);
      res.status(500).json({ error: process.env.NODE_ENV === 'production' ? 'An internal error occurred.' : err.message });
    }
  };
};
