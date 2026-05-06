import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { TenantRequest } from '../middleware/tenant';
import { sendSuccess, sendError } from '../utils/response';

const router = Router();

/**
 * GET /whatsapp/status
 * Returns the WhatsApp integration status and config health.
 * Does NOT send any message — just validates configuration.
 */
router.get('/status', requireAuth, async (_req: TenantRequest, res) => {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN || '';
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
  const adminNumber = process.env.ADMIN_WHATSAPP_NUMBER || '';

  const isConfigured = !!(accessToken && phoneNumberId);
  const isMockMode = !isConfigured;

  // If configured, ping the Meta Graph API to validate credentials
  if (isConfigured) {
    try {
      const pingRes = await fetch(
        `https://graph.facebook.com/v21.0/${phoneNumberId}?fields=display_phone_number,verified_name,quality_rating`,
        {
          headers: { 'Authorization': `Bearer ${accessToken}` }
        }
      );
      const data = await pingRes.json() as {
        display_phone_number?: string;
        verified_name?: string;
        quality_rating?: string;
        error?: { message: string; code: number };
      };

      if (!pingRes.ok || data.error) {
        return sendSuccess(res, {
          configured: true,
          connected: false,
          mockMode: false,
          adminNumberSet: !!adminNumber,
          error: data.error?.message || `Meta API returned ${pingRes.status}`,
          phoneNumber: null,
          businessName: null,
          qualityRating: null,
        }, 'WhatsApp status: configuration error');
      }

      return sendSuccess(res, {
        configured: true,
        connected: true,
        mockMode: false,
        adminNumberSet: !!adminNumber,
        error: null,
        phoneNumber: data.display_phone_number || null,
        businessName: data.verified_name || null,
        qualityRating: data.quality_rating || null,
      }, 'WhatsApp connected');
    } catch (err: unknown) {
      return sendSuccess(res, {
        configured: true,
        connected: false,
        mockMode: false,
        adminNumberSet: !!adminNumber,
        error: err instanceof Error ? err.message : 'Network error reaching Meta API',
        phoneNumber: null,
        businessName: null,
        qualityRating: null,
      }, 'WhatsApp status: network error');
    }
  }

  // Not configured → mock mode
  return sendSuccess(res, {
    configured: false,
    connected: false,
    mockMode: isMockMode,
    adminNumberSet: !!adminNumber,
    error: null,
    phoneNumber: null,
    businessName: null,
    qualityRating: null,
    setupGuide: {
      step1: 'Go to https://developers.facebook.com → Create App → WhatsApp',
      step2: 'Add WHATSAPP_ACCESS_TOKEN to backend/.env',
      step3: 'Add WHATSAPP_PHONE_NUMBER_ID to backend/.env',
      step4: 'Add ADMIN_WHATSAPP_NUMBER to backend/.env (your number with country code)',
    }
  }, 'WhatsApp not configured — running in mock mode');
});

/**
 * POST /whatsapp/test
 * Send a test WhatsApp message to the admin number to verify the integration.
 */
router.post('/test', requireAuth, async (_req: TenantRequest, res) => {
  const adminNumber = process.env.ADMIN_WHATSAPP_NUMBER || '';
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN || '';
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || '';

  if (!adminNumber) {
    return sendError(res, 'ADMIN_WHATSAPP_NUMBER is not set in backend/.env', 400);
  }

  if (!accessToken || !phoneNumberId) {
    return sendError(res, 'WhatsApp is not configured. Add WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID to .env', 503);
  }

  try {
    const cleaned = adminNumber.replace(/[\s\-\+\(\)]/g, '');
    const phone = cleaned.length === 10 ? '91' + cleaned : cleaned;

    const response = await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: phone,
          type: 'text',
          text: {
            preview_url: false,
            body: `✅ *AcademyFlow — WhatsApp Test*\n\nYour WhatsApp integration is working correctly!\n\n📅 ${new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}\n\n🚀 AcademyFlow`
          }
        })
      }
    );

    const data = await response.json() as {
      messages?: { id: string }[];
      error?: { message: string };
    };

    if (!response.ok || data.error) {
      return sendError(res, data.error?.message || `Meta API returned ${response.status}`, 400);
    }

    sendSuccess(res, { messageId: data.messages?.[0]?.id, sentTo: phone }, 'Test message sent successfully!');
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to send test message', 500);
  }
});

export default router;
