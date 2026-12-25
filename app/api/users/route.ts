import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// GET - List all users (Admin only) with search, role, and institution filters
// SUPER_ADMIN sees all users globally; ADMIN sees only their own institution's users
export async function GET(req: Request) {
  try {
    const { role: userRole, user: adminUser } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);

    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || '';
    const role = searchParams.get('role');
    const institutionId = searchParams.get('institutionId');

    const where: Record<string, unknown> = {};

    // Strict tenant isolation: ADMIN can only see users in their own institution.
    // Fail closed: an ADMIN with no institution sees nobody (never an unscoped global list).
    // SUPER_ADMIN bypasses this and sees all users globally.
    if (userRole === 'ADMIN') {
      if (!adminUser.institutionId) {
        return NextResponse.json({ users: [], institutions: [] });
      }
      where.institutionId = adminUser.institutionId;
    }
    // SUPER_ADMIN: no institution filter — full global visibility

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { username: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (role && role !== 'ALL') {
      where.role = role;
    }

    // Only apply institutionId filter from query params for SUPER_ADMIN
    if (userRole === 'SUPER_ADMIN' && institutionId && institutionId !== 'ALL') {
      where.institutionId = institutionId;
    }

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        clerkId: true,
        email: true,
        name: true,
        username: true,
        firstName: true,
        lastName: true,
        imageUrl: true,
        role: true,
        institutionId: true,
        programmeId: true,
        year: true,
        period: true,
        onboarded: true,
        createdAt: true,
        updatedAt: true,
        institution: {
          select: {
            id: true,
            name: true,
            shortName: true,
          },
        },
        _count: {
          select: {
            enrollments: true,
            courses: true,
            announcements: true,
            videos: true,
            quizzes: true,
            tests: true,
            assignments: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Also fetch all institutions for the filter dropdown
    const institutions = await prisma.university.findMany({
      where: { isActive: true },
      select: { id: true, name: true, shortName: true },
      orderBy: { name: 'asc' },
    });

    return NextResponse.json({ users, institutions });
  } catch {
    console.error('Error fetching users');
    return NextResponse.json(
      { error: 'Failed to fetch users' },
      { status: 500 }
    );
  }
}