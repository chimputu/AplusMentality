import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { buildCourseResourceScopeWhereFromUser, isUserAuthorizedForCourse } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    try {
        const auth = await getAuthUser();
        if (!auth) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);

        const category = searchParams.get('category');
        const courseCode = searchParams.get('courseCode');
        const courseId = searchParams.get('courseId');
        const year = searchParams.get('year');
        const includeTutorials =
            searchParams.get('includeTutorials') === '1' ||
            category === 'tutorial_sheet';

        const institutionId =
            searchParams.get('institutionId') || searchParams.get('institution');

        const universityId =
            searchParams.get('universityId') || searchParams.get('university');

        const where: Record<string, unknown> = {};
        const tutorialWhere: Record<string, unknown> = {};

        if (category) where.category = category;
        if (courseCode) {
            where.courseCode = courseCode;
            tutorialWhere.course = {
                ...(tutorialWhere.course as Record<string, unknown> | undefined),
                code: courseCode,
            };
        }
        if (courseId) {
            where.courseId = courseId;
            tutorialWhere.courseId = courseId;
        }
        if (year) where.year = parseInt(year, 10);

        const instFilter = institutionId || universityId;
        if (instFilter) {
            where.course = {
                ...(where.course as Record<string, unknown> | undefined),
                programme: { institutionId: instFilter },
            };
            tutorialWhere.course = {
                ...(tutorialWhere.course as Record<string, unknown> | undefined),
                programme: { institutionId: instFilter },
            };
        }

        // SECURITY: Filter by user's academic scope (university, year, period)
        const scopeWhere = buildCourseResourceScopeWhereFromUser(auth.user);
        if (scopeWhere.course) {
            where.course = {
                ...(where.course as Record<string, unknown> | undefined),
                ...scopeWhere.course,
            };
            tutorialWhere.course = {
                ...(tutorialWhere.course as Record<string, unknown> | undefined),
                ...scopeWhere.course,
            };
        }

        const rawPage = parseInt(searchParams.get('page') || '1', 10);
        const rawLimit = parseInt(searchParams.get('limit') || '200', 10);
        const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
        const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 500) : 200;
        const skip = (page - 1) * limit;

        const papers = await prisma.pastPaper.findMany({
            where,
            skip,
            take: limit,
            include: {
                creator: {
                    select: { name: true },
                },
                course: {
                    select: {
                        id: true,
                        code: true,
                        title: true,
                        description: true,
                        programme: {
                            select: {
                                id: true,
                                name: true,
                                institutionId: true,
                                institution: {
                                    select: {
                                        id: true,
                                        name: true,
                                        slug: true,
                                        shortName: true,
                                    },
                                },
                            },
                        },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        const normalizedPapers = papers.map((p) => ({
            ...p,
            source: 'past_paper' as const,
        }));

        if (!includeTutorials || year) {
            return NextResponse.json(normalizedPapers);
        }

        const tutorialSheets = await prisma.tutorialSheet.findMany({
            where: tutorialWhere,
            skip,
            take: limit,
            include: {
                course: {
                    select: {
                        id: true,
                        code: true,
                        title: true,
                        description: true,
                        programme: {
                            select: {
                                id: true,
                                name: true,
                                institutionId: true,
                                institution: {
                                    select: {
                                        id: true,
                                        name: true,
                                        slug: true,
                                        shortName: true,
                                    },
                                },
                            },
                        },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        const normalizedTutorials = tutorialSheets.map((sheet) => {
            const lowerUrl = sheet.url.toLowerCase();
            let fileType: string | null = null;
            if (lowerUrl.includes('.pdf')) fileType = 'pdf';
            else if (lowerUrl.includes('.docx')) fileType = 'docx';
            else if (lowerUrl.includes('.doc')) fileType = 'doc';
            else if (/\.(png|jpe?g|webp|gif|svg)/.test(lowerUrl)) fileType = 'image';

            return {
                id: `tutorial-${sheet.id}`,
                title: sheet.title,
                description: `Tutorial Sheet ${sheet.number}`,
                courseCode: sheet.course?.code ?? null,
                year: null,
                semester: null,
                category: 'tutorial_sheet',
                fileUrl: sheet.url,
                fileType,
                fileSize: null,
                thumbnailUrl: null,
                courseId: sheet.courseId,
                course: sheet.course,
                creator: null,
                source: 'tutorial_sheet' as const,
                createdAt: sheet.createdAt,
            };
        });

        return NextResponse.json([...normalizedPapers, ...normalizedTutorials]);
    } catch (error) {
        console.error('[past-papers GET] Error:', error);
        return NextResponse.json([]);
    }
}

export async function POST(req: NextRequest) {
    try {
        const auth = await getAuthUser(['TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
        if (!auth) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();

        const {
            title,
            description,
            courseCode,
            courseId,
            year,
            semester,
            category,
            fileUrl,
            fileType,
            fileSize,
            thumbnailUrl,
        } = body;

        if (!title || !fileUrl) {
            return NextResponse.json(
                { error: 'Title and file URL are required' },
                { status: 400 }
            );
        }

        if (!courseId) {
            return NextResponse.json(
                { error: 'Course is required' },
                { status: 400 }
            );
        }

        const course = await prisma.course.findUnique({
            where: { id: courseId },
            select: {
                id: true,
                code: true,
                year: true,
                period: true,
                tutorId: true,
                createdBy: true,
                programme: { select: { institutionId: true } },
            },
        });

        if (!course) {
            return NextResponse.json(
                { error: 'Course not found' },
                { status: 404 }
            );
        }

        // SECURITY: Verify the user is authorized for this course (scope + assignment)
        if (!await isUserAuthorizedForCourse(auth.user, course)) {
            return NextResponse.json(
                { error: 'You are not authorized to upload to this course' },
                { status: 403 }
            );
        }

        const paper = await prisma.pastPaper.create({
            data: {
                title,
                description: description || null,
                courseCode: courseCode || course.code || null,
                courseId,
                year: year ? parseInt(String(year)) : null,
                semester: semester || null,
                category: category || 'final_exam',
                fileUrl,
                fileType: fileType || null,
                fileSize: fileSize ? parseInt(String(fileSize)) : null,
                thumbnailUrl:
                    typeof thumbnailUrl === 'string' && thumbnailUrl.trim()
                        ? thumbnailUrl.trim()
                        : null,
                createdBy: auth.userId,
            },
            include: {
                course: {
                    select: {
                        id: true,
                        code: true,
                        title: true,
                        programme: {
                            select: {
                                id: true,
                                name: true,
                                institution: {
                                    select: {
                                        id: true,
                                        name: true,
                                        slug: true,
                                    },
                                },
                            },
                        },
                    },
                },
            },
        });

        return NextResponse.json(paper, { status: 201 });
    } catch (error: unknown) {
        console.error('[past-papers POST] Error:', error);
        return NextResponse.json(
            { error: (error instanceof Error ? error.message : String(error)) || 'Failed to create past paper' },
            { status: 500 }
        );
    }
}