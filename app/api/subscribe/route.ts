import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { sendTextEmail } from '@/lib/email/send';
import { createRateLimit } from '@/lib/rate-limit';
import { z } from 'zod';

const subscriptionSchema = z.object({
  email: z.string().trim().email().max(254),
}).strict();

const ipLimiter = createRateLimit({ maxRequests: 10, windowMs: 60_000 });
const emailLimiter = createRateLimit({ maxRequests: 2, windowMs: 10 * 60_000 });

/**
 * POST /api/subscribe
 * Newsletter subscription endpoint using Brevo server-side email.
 * Replaces the client-side EmailJS integration.
 */
export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    const parsed = subscriptionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Valid email is required' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const clientIp = request.headers.get('x-real-ip')?.trim() ||
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    const emailKey = createHash('sha256').update(email).digest('hex');
    const ipKey = clientIp
      ? createHash('sha256').update(clientIp).digest('hex')
      : null;
    const [emailLimit, ipLimit] = await Promise.all([
      emailLimiter(`subscribe:email:${emailKey}`),
      ipKey ? ipLimiter(`subscribe:ip:${ipKey}`) : Promise.resolve({ allowed: true }),
    ]);
    if (!emailLimit.allowed || !ipLimit.allowed) {
      return NextResponse.json({ error: 'Too many subscription attempts. Try again later.' }, { status: 429 });
    }

    const result = await sendTextEmail({
      to: 'kafiswegchimputu@gmail.com',
      subject: 'New A+ Mentality Subscriber!',
      text: `A new student has subscribed to the A+ Mentality newsletter.\n\nEmail: ${email}\nDate: ${new Date().toLocaleString()}`,
    });

    if (result.success) {
      return NextResponse.json(
        { success: true, message: 'Subscription successful' },
        { status: 200 }
      );
    } else {
      return NextResponse.json(
        { error: 'Failed to process subscription' },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('[Subscribe API] Error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
