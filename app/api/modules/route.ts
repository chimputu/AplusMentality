import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkCourseManageAccess, checkModuleManageAccess } from '@/lib/auth/course-access';
import { recordActivityLog } from '@/lib/audit-logger';

const MANAGE_ROLES = ['ADMIN', 'SUPER_ADMIN', 'TUTOR', 'LECTURER'];

// GET - List all modules for a course
export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthUser(MANAGE_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const courseId = searchParams.get('courseId');

    if (!courseId) {
      return NextResponse.json(
        { error: 'Course ID is required' },
        { status: 400 }
      );
    }

    const access = await checkCourseManageAccess(auth, courseId);
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.reason === 'not_found' ? 'Course not found' : 'Forbidden' },
        { status: access.reason === 'not_found' ? 404 : 403 }
      );
    }

    const modules = await prisma.module.findMany({
      where: { courseId },
      include: {
        lessons: {
          orderBy: { order: 'asc' },
          include: {
            video: true,
            slides: true,
            quiz: true,
          },
        },
      },
      orderBy: { order: 'asc' },
    });

    return NextResponse.json(modules);
  } catch (error) {
    console.error('Error fetching modules:', error);
    return NextResponse.json(
      { error: 'Failed to fetch modules' },
      { status: 500 }
    );
  }
}

// POST - Create a new module
export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(MANAGE_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { title, description, order, courseId } = body;

    if (!title || !courseId) {
      return NextResponse.json(
        { error: 'Title and course ID are required' },
        { status: 400 }
      );
    }

    const access = await checkCourseManageAccess(auth, courseId);
    if (!access.allowed) {
      return NextResponse.json(
        {
          error:
            access.reason === 'not_found'
              ? 'Course not found'
              : 'You can only add modules to courses you manage',
        },
        { status: access.reason === 'not_found' ? 404 : 403 }
      );
    }

    // Get the highest order number
    const lastModule = await prisma.module.findFirst({
      where: { courseId },
      orderBy: { order: 'desc' },
    });

    const mod = await prisma.module.create({
      data: {
        title,
        description,
        order: order ?? (lastModule ? lastModule.order + 1 : 0),
        courseId,
      },
      include: {
        course: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    });

    void recordActivityLog({
      userId: auth.user.id,
      universityId: access.institutionId,
      userRole: auth.role,
      category: 'CONTENT_UPLOAD',
      action: `Created module "${mod.title}" in ${mod.course.title}`,
      request: req,
      resourceType: 'Module',
      resourceId: mod.id,
      metadata: { courseId },
    });

    return NextResponse.json(mod, { status: 201 });
  } catch (error: unknown) {
    console.error('Error creating module:', error);
    return NextResponse.json(
      { error: 'Failed to create module' },
      { status: 500 }
    );
  }
}

// PUT - Update a module
export async function PUT(req: NextRequest) {
  try {
    const auth = await getAuthUser(MANAGE_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { id, title, description, order } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'Module ID is required' },
        { status: 400 }
      );
    }

    const access = await checkModuleManageAccess(auth, id);
    if (!access.allowed) {
      return NextResponse.json(
        {
          error:
            access.reason === 'not_found'
              ? 'Module not found'
              : 'You can only edit modules in courses you manage',
        },
        { status: access.reason === 'not_found' ? 404 : 403 }
      );
    }

    const mod = await prisma.module.update({
      where: { id },
      data: {
        title,
        description,
        order,
      },
      include: {
        course: {
          select: {
            id: true,
            title: true,
          },
        },
        lessons: {
          orderBy: { order: 'asc' },
          include: {
            video: true,
            slides: true,
            quiz: true,
          },
        },
      },
    });

    void recordActivityLog({
      userId: auth.user.id,
      universityId: access.institutionId,
      userRole: auth.role,
      category: 'CONTENT_UPLOAD',
      action: `Updated module "${mod.title}" in ${mod.course.title}`,
      request: req,
      resourceType: 'Module',
      resourceId: mod.id,
      metadata: { courseId: access.courseId },
    });

    return NextResponse.json(mod);
  } catch (error: unknown) {
    console.error('Error updating module:', error);

    if ((error as { code?: string })?.code === 'P2025') {
      return NextResponse.json(
        { error: 'Module not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to update module' },
      { status: 500 }
    );
  }
}

// DELETE - Delete a module
export async function DELETE(req: NextRequest) {
  try {
    const auth = await getAuthUser(MANAGE_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Module ID is required' },
        { status: 400 }
      );
    }

    const access = await checkModuleManageAccess(auth, id);
    if (!access.allowed) {
      return NextResponse.json(
        {
          error:
            access.reason === 'not_found'
              ? 'Module not found'
              : 'You can only delete modules in courses you manage',
        },
        { status: access.reason === 'not_found' ? 404 : 403 }
      );
    }

    await prisma.module.delete({
      where: { id },
    });

    void recordActivityLog({
      userId: auth.user.id,
      universityId: access.institutionId,
      userRole: auth.role,
      category: 'CONTENT_UPLOAD',
      action: `Deleted module ${id}`,
      request: req,
      resourceType: 'Module',
      resourceId: id,
      metadata: { courseId: access.courseId },
    });

    return NextResponse.json({ message: 'Module deleted successfully' });
  } catch (error: unknown) {
    console.error('Error deleting module:', error);

    if ((error as { code?: string })?.code === 'P2025') {
      return NextResponse.json(
        { error: 'Module not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to delete module' },
      { status: 500 }
    );
  }
}