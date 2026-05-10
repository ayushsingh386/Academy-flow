import { Response } from 'express';

/**
 * Standard Success Response
 * Format: { success: true, data: any, message: string }
 */
export const sendSuccess = (res: Response, data: unknown, message: string = '', status: number = 200) => {
  return res.status(status).json({
    success: true,
    data,
    message
  });
};

// ── Patterns that indicate internal/DB details leaking ──
const INTERNAL_PATTERNS = [
  /duplicate key/i,
  /violates (unique|foreign key|check|not-null) constraint/i,
  /relation ".*" does not exist/i,
  /column ".*" (does not exist|of relation)/i,
  /permission denied for (table|schema|function)/i,
  /JWT/i,
  /SUPABASE/i,
  /pg_/i,
  /syntax error at or near/i,
  /invalid input syntax/i,
  /null value in column/i,
  /row-level security/i,
  /password authentication failed/i,
  /could not connect/i,
  /ECONNREFUSED/i,
  /timeout/i,
];

// ── Friendly messages for known Supabase/Postgres error patterns ──
const FRIENDLY_MAP: Array<{ pattern: RegExp; message: string }> = [
  { pattern: /duplicate key.*unique/i, message: 'This record already exists. Please use a different value.' },
  { pattern: /violates foreign key/i, message: 'This operation references a record that does not exist.' },
  { pattern: /violates not-null/i, message: 'A required field is missing. Please fill in all required fields.' },
  { pattern: /violates check constraint/i, message: 'One or more values are outside the allowed range.' },
  { pattern: /null value in column/i, message: 'A required field is missing.' },
  { pattern: /permission denied/i, message: 'You do not have permission to perform this action.' },
  { pattern: /row-level security/i, message: 'Access denied. You cannot access this resource.' },
  { pattern: /(ECONNREFUSED|could not connect|timeout)/i, message: 'Service temporarily unavailable. Please try again.' },
];

/**
 * Sanitizes an error message to prevent leaking internal details.
 * In development, returns the raw message for debugging.
 * In production, scrubs any message that matches internal patterns.
 */
function sanitizeErrorMessage(rawMessage: string, statusCode: number): string {
  const isDev = process.env.NODE_ENV !== 'production';

  // In development, always show the raw message for debugging
  if (isDev) return rawMessage;

  // For 5xx errors in production, always use a generic message
  if (statusCode >= 500) {
    return 'An internal server error occurred. Please try again later.';
  }

  // For 4xx errors, check if the message leaks internal details
  const leaksInternals = INTERNAL_PATTERNS.some(p => p.test(rawMessage));

  if (leaksInternals) {
    // Try to find a user-friendly replacement
    for (const { pattern, message } of FRIENDLY_MAP) {
      if (pattern.test(rawMessage)) return message;
    }
    // Fallback: generic message if no friendly match found
    return 'The request could not be processed. Please check your input and try again.';
  }

  // Message doesn't contain internal details — safe to return as-is
  return rawMessage;
}

/**
 * Standard Error Response
 * Format: { success: false, message: string }
 * 
 * Automatically sanitizes error messages in production to prevent
 * leaking database internals (table names, constraint names, etc.)
 */
export const sendError = (res: Response, message: string, status: number = 500) => {
  // Always log the full raw error server-side for debugging
  if (status >= 500) {
    console.error(`[Internal Error] [${status}] ${message}`);
  } else if (status >= 400) {
    console.warn(`[Client Error] [${status}] ${message}`);
  }

  const safeMessage = sanitizeErrorMessage(message, status);

  return res.status(status).json({
    success: false,
    message: safeMessage
  });
};

/**
 * Centrally handles route errors by logging them and sending a sanitized response.
 */
export const handleRouteError = (res: Response, err: unknown, context: string) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[Route Error] [${context}]`, message);
  return sendError(res, message, 500);
};

