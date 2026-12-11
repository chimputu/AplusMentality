import { NextRequest, NextResponse } from 'next/server';
import { requireApiRole } from '@/lib/auth/api-auth';
import { InvitationError, resendInvitation } from '@/lib/invitations/service';
import { RoleAuthorizationError, RoleConstraintError } from '@/lib/auth/role-guards';
import { UnsafeClerkEnvironmentError } from '@/lib/clerk/safety';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const authResult = await requireApiRole(['ADMIN', 'SUPER_ADMIN']);
    if (authResult instanceof NextResponse) return authResult;

    const { id } = await params;
    const result = await resendInvitation(
      {
        id: authResult.user.id,
        clerkId: authResult.user.clerkId,
        role: authResult.user.role,
        institutionId: authResult.user.institutionId,
      },
      id,
      req.headers.get('x-request-id'),
    );

    return NextResponse.json({
      success: true,
      invitation: result.invitation,
      invitationUrl: result.invitationUrl,
      emailSent: result.emailSent,
    });
  } catch (err) {
    if (
      err instanceof InvitationError ||
      err instanceof RoleAuthorizationError ||
      err instanceof RoleConstraintError ||
      err instanceof UnsafeClerkEnvironmentError
    ) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[Invite Resend API] Request failed');
    return NextResponse.json({ error: 'Failed to resend invitation' }, { status: 500 });
  }
}
