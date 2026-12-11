import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { Role } from '@/generated/prisma/client';
import { requireApiRole } from '@/lib/auth/api-auth';
import {
  addUserDirectlyAndInvite,
  createInvitationByLink,
  InvitationError,
  listInvitations,
} from '@/lib/invitations/service';
import { RoleAuthorizationError, RoleConstraintError } from '@/lib/auth/role-guards';
import { UnsafeClerkEnvironmentError } from '@/lib/clerk/safety';

const inviteRequestSchema = z.object({
  mode: z.enum(['link', 'direct']).optional().default('link'),
  email: z.string().email(),
  role: z.nativeEnum(Role),
  institutionId: z.string().min(1).nullable().optional(),
  firstName: z.string().trim().max(100).optional(),
  lastName: z.string().trim().max(100).optional(),
  expiresInDays: z.number().int().min(1).max(30).optional(),
});

function toErrorResponse(err: unknown) {
  if (
    err instanceof InvitationError ||
    err instanceof RoleAuthorizationError ||
    err instanceof RoleConstraintError ||
    err instanceof UnsafeClerkEnvironmentError
  ) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof z.ZodError) {
    return NextResponse.json({ error: err.issues[0]?.message || 'Invalid invitation payload' }, { status: 400 });
  }
  console.error('[Invite API] Request failed:', err instanceof Error ? err.message : 'unknown error');
  return NextResponse.json({ error: 'Failed to process invitation request' }, { status: 500 });
}

export async function GET() {
  try {
    const authResult = await requireApiRole(['ADMIN', 'SUPER_ADMIN']);
    if (authResult instanceof NextResponse) return authResult;

    const invitations = await listInvitations({
      id: authResult.user.id,
      clerkId: authResult.user.clerkId,
      role: authResult.user.role,
      institutionId: authResult.user.institutionId,
    });

    return NextResponse.json({ invitations });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireApiRole(['ADMIN', 'SUPER_ADMIN']);
    if (authResult instanceof NextResponse) return authResult;

    const rawBody = await req.json();
    const input = inviteRequestSchema.parse(rawBody);
    const requestId = req.headers.get('x-request-id');

    const actor = {
      id: authResult.user.id,
      clerkId: authResult.user.clerkId,
      role: authResult.user.role,
      institutionId: authResult.user.institutionId,
    };

    if (input.mode === 'direct') {
      const result = await addUserDirectlyAndInvite(actor, input, requestId);
      return NextResponse.json({
        success: true,
        mode: 'direct',
        user: {
          id: result.user.id,
          clerkId: result.user.clerkId,
          email: result.user.email,
          role: result.user.role,
          institutionId: result.user.institutionId,
        },
        invitation: result.invitation,
        invitationUrl: result.invitationUrl,
        emailSent: result.emailSent,
      }, { status: 201 });
    }

    const result = await createInvitationByLink(actor, input, requestId);
    return NextResponse.json({
      success: true,
      mode: 'link',
      invitation: result.invitation,
      invitationUrl: result.invitationUrl,
      emailSent: result.emailSent,
    }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
