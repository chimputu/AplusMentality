import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { clerkId: userId },
      select: { role: true, institutionId: true, onboarded: true },
    });

    if (!user) {
      return NextResponse.json({
        exists: false,
        role: null,
        hasInstitution: false,
        onboarded: false,
      });
    }

    return NextResponse.json({
      exists: true,
      role: user.role,
      hasInstitution: Boolean(user.institutionId),
      onboarded: user.onboarded,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to resolve user role' }, { status: 500 });
  }
}