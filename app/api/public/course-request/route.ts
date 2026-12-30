import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimit } from '@/lib/rate-limit';

const publicCourseRequestLimiter = createRateLimit({
  maxRequests: 5,
  windowMs: 60 * 60 * 1000, // 5 requests per hour per IP
  prefix: 'public-course-request',
});

const schema = z.object({
  courseName: z.string().trim().min(2).max(160),
  university: z.string().trim().max(120).optional().default(''),
  email: z.string().trim().email().max(160).optional().or(z.literal('')),
  // Honeypot field — bots typically fill this; humans leave it empty.
  website: z.string().max(200).optional().default(''),
});

// POST — spam-protected public "Request a course" endpoint.
// Never inserts fake courses into the Course table.
export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';
    const key = createHash('sha256').update(ip).digest('hex');
    const limit = await publicCourseRequestLimiter(key);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        {
          status: 429,
          headers: { 'Retry-After': String(Math.max(1, Math.ceil(limit.resetIn / 1000))) },
        },
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please enter a course name (at least 2 characters).' },
        { status: 400 },
      );
    }

    // Silent success for bots tripping the honeypot field.
    if (parsed.data.website.trim().length > 0) {
      return NextResponse.json({ received: true }, { status: 201 });
    }

    // Log cleanly for admin follow-up without inserting fake Course records into the DB.
    console.info('[public/course-request]', {
      courseName: parsed.data.courseName,
      university: parsed.data.university || null,
      hasEmail: Boolean(parsed.data.email),
    });

    return NextResponse.json({ received: true }, { status: 201 });
  } catch (err) {
    console.error('[public/course-request POST] Error:', err);
    return NextResponse.json(
      { error: 'Could not submit request right now.' },
      { status: 500 },
    );
  }
}
