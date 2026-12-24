import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// POST - Create announcement (Admin or Super Admin only)
// ADMIN can strictly only post to their own institution; SUPER_ADMIN can post globally or to any institution
export async function POST(req: NextRequest) {
  const { userId, role } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);
  const body = await req.json();
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const content = typeof body?.content === 'string' ? body.content.trim() : '';
  const rawInstitutionId =
    typeof body?.institutionId === 'string' ? body.institutionId.trim() : '';

  if (!title || !content) {
    return NextResponse.json(
      { error: 'Title and content are required' },
      { status: 400 }
    );
  }

  // Look up the author's institution
  const author = await prisma.user.findUnique({
    where: { clerkId: userId },
    select: { institutionId: true },
  });

  let announcementInstitutionId: string | null = null;

  if (role === 'SUPER_ADMIN') {
    // Super Admin can post globally (null) or to any valid institution
    if (rawInstitutionId) {
      const inst = await prisma.university.findUnique({
        where: { id: rawInstitutionId },
        select: { id: true },
      });
      if (!inst) {
        return NextResponse.json(
          { error: 'Selected university was not found' },
          { status: 400 }
        );
      }
      announcementInstitutionId = inst.id;
    } else {
      announcementInstitutionId = null;
    }
  } else {
    // University Admin is strictly locked to their own institution
    if (!author?.institutionId) {
      return NextResponse.json(
        { error: 'Your admin account must be assigned to a university before posting announcements.' },
        { status: 403 }
      );
    }
    if (rawInstitutionId && rawInstitutionId !== author.institutionId) {
      return NextResponse.json(
        { error: 'University admins can only post announcements for their own university.' },
        { status: 403 }
      );
    }
    announcementInstitutionId = author.institutionId;
  }

  const announcement = await prisma.announcement.create({
    data: {
      title,
      content,
      authorId: userId,
      institutionId: announcementInstitutionId,
    },
    include: {
      author: {
        select: { name: true },
      },
      institution: {
        select: { id: true, name: true },
      },
    },
  });

  return NextResponse.json(announcement, { status: 201 });
}

// GET - Fetch announcements with strict institution scoping
// SUPER_ADMIN sees all announcements
// Users with an institution see their institution's announcements + global ones (institutionId = null)
// Users without an institution see ONLY global announcements (never another university's private announcements)
export async function GET(_req: NextRequest) {
  const { userId, role } = await requireAuth();

  const user = await prisma.user.findUnique({
    where: { clerkId: userId },
    select: { institutionId: true, role: true },
  });

  const where: Record<string, unknown> = {};

  if (role === 'SUPER_ADMIN') {
    // Platform Owner sees all announcements across all universities + global
  } else if (user?.institutionId) {
    // Students and University Admins see their own university's announcements + global ones
    where.OR = [
      { institutionId: user.institutionId },
      { institutionId: null },
    ];
  } else {
    // Users not assigned to a university only see global announcements
    where.institutionId = null;
  }

  const announcements = await prisma.announcement.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      author: {
        select: { name: true },
      },
      institution: {
        select: { id: true, name: true },
      },
    },
  });

  return NextResponse.json(announcements);
}