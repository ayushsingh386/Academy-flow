import nodemailer from 'nodemailer';
import { sendWhatsAppViaTemplate } from '../utils/whatsapp';

interface MessageOptions {
  to: string;
  subject?: string;
  body: string;
  type: 'email' | 'whatsapp';
  academyId: string;
  templateType?: 'NEW_LEAD' | 'DEMO_REMINDER' | 'PAYMENT_REMINDER';
  variables?: any;
}

class MessagingService {
  private emailTransporter: nodemailer.Transporter | null = null;

  constructor() {
    if (process.env.SMTP_HOST && process.env.SMTP_USER) {
      this.emailTransporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      });
    }
  }

  async send(options: MessageOptions) {
    if (options.type === 'email') {
      return this.sendEmail(options);
    } else if (options.type === 'whatsapp') {
      return this.sendWhatsApp(options);
    }
  }

  private async sendEmail({ to, subject, body }: MessageOptions) {
    if (!this.emailTransporter) {
      console.log(`[Email MOCK] To: ${to}, Subject: ${subject}, Body: ${body}`);
      return { success: true, message: 'Email logged (mock mode)' };
    }

    try {
      await this.emailTransporter.sendMail({
        from: `"Imperial Chess Academy" <${process.env.SMTP_USER}>`,
        to,
        subject: subject || 'Notification from Imperial Chess Academy',
        text: body,
        html: `<div style="font-family: sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
                <h2 style="color: #2563eb;">Imperial Chess Academy</h2>
                <p>${body}</p>
                <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
                <small style="color: #999;">Automated notification. Please do not reply.</small>
              </div>`
      });
      return { success: true };
    } catch (err) {
      console.error('[Email Send Error]', err);
      return { success: false, error: err };
    }
  }

  private async sendWhatsApp({ to, academyId, templateType, variables, body }: MessageOptions) {
    if (templateType) {
      return sendWhatsAppViaTemplate(academyId, templateType, to, variables);
    }
    
    // Fallback/Direct message mock
    console.log(`[WhatsApp Direct MOCK] To: ${to}, Body: ${body}`);
    return { success: true, message: 'WhatsApp logged (mock mode)' };
  }
}

export const messagingService = new MessagingService();
