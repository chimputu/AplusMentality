// lib/email/send.ts — Server-side email sending via Brevo
// Migrated from EmailJS (client-side only) to Brevo for reliable server-side delivery
// Free plan: 300 emails/day, no custom domain required
// Uses @getbrevo/brevo v6 SDK with BrevoClient API

import 'server-only';

import * as Sentry from '@sentry/nextjs';
import { BrevoClient } from '@getbrevo/brevo';

let brevoClient: BrevoClient | null = null;

function getBrevoClient(apiKey: string) {
  if (brevoClient) return brevoClient;
  brevoClient = new BrevoClient({ apiKey });
  return brevoClient;
}

/**
 * Options for sending an email via Brevo.
 */
interface SendEmailOptions {
  to: string | string[];
  subject: string;
  // HTML body content (rendered from React email templates or plain HTML strings)
  html: string;
  replyTo?: string;
}

/**
 * Send an email via Brevo transactional API.
 * Uses BrevoClient v6 SDK: client.transactionalEmails.sendTransacEmail({ ... })
 * Fails gracefully when BREVO_API_KEY or EMAIL_FROM is not configured.
 */
export async function sendEmail({
  to,
  subject,
  html,
  replyTo,
}: SendEmailOptions) {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  if (!apiKey) {
    console.warn('[email] BREVO_API_KEY missing. Skipping send.');
    return { success: false, error: 'BREVO_API_KEY missing' };
  }

  const emailFrom = process.env.EMAIL_FROM?.trim();
  if (!emailFrom) {
    console.warn('[email] EMAIL_FROM missing. Skipping send.');
    return { success: false, error: 'EMAIL_FROM missing' };
  }

  const emailFromName = process.env.EMAIL_FROM_NAME?.trim() || 'A+ Mentality';
  const resolvedReplyTo = replyTo?.trim() || process.env.EMAIL_REPLY_TO?.trim() || emailFrom;

  try {
    const client = getBrevoClient(apiKey);

    const result = await client.transactionalEmails.sendTransacEmail({
      sender: {
        name: emailFromName,
        email: emailFrom,
      },
      to: (Array.isArray(to) ? to : [to]).map((email) => ({ email })),
      subject,
      htmlContent: html,
      replyTo: {
        email: resolvedReplyTo,
        name: emailFromName,
      },
    });

    // Email sent successfully — no need to log recipient addresses in production

    return { success: true, id: result.messageId };
  } catch (err: unknown) {
    console.error('[email] Brevo send failed');
    Sentry.captureException(err);

    return { success: false, error: 'Email delivery failed' };
  }
}

/**
 * Send an email with a plain text body (converted to simple HTML).
 * Useful for quick notifications without React templates.
 */
export async function sendTextEmail({
  to,
  subject,
  text,
  replyTo,
}: {
  to: string | string[];
  subject: string;
  text: string;
  replyTo?: string;
}) {
  // Convert plain text to simple HTML
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 20px; line-height: 1.6; color: #333;">
        ${text.replace(/\n/g, '<br>')}
      </body>
    </html>
  `;

  return sendEmail({ to, subject, html, replyTo });
}
