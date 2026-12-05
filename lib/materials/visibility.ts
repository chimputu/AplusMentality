import type { Prisma, User } from '@/generated/prisma/client';
import type { MaterialType } from '@/generated/prisma/enums';

export type MaterialReader = Pick<User, 'id' | 'clerkId' | 'role' | 'institutionId'> | null;

const publishedMaterial: Prisma.MaterialWhereInput = {
  status: 'PUBLISHED',
  deletedAt: null,
};

const materialAvailableForReading: Prisma.MaterialWhereInput = {
  OR: [
    { files: { some: { fileState: 'CLEAN', uploadState: 'COMPLETED' } } },
    { externalUrl: { not: null } },
  ],
};

export function buildMaterialVisibilityWhere(reader: MaterialReader): Prisma.MaterialWhereInput {
  if (!reader) return { AND: [publishedMaterial, materialAvailableForReading, { visibility: 'PUBLIC' }] };
  if (reader.role === 'SUPER_ADMIN') return { AND: [publishedMaterial, materialAvailableForReading] };

  if (reader.role === 'ADMIN') {
    if (!reader.institutionId) return { AND: [publishedMaterial, materialAvailableForReading, { visibility: 'PUBLIC' }] };
    return {
      AND: [
        publishedMaterial,
        materialAvailableForReading,
        { OR: [{ visibility: 'PUBLIC' }, { institutionId: reader.institutionId }] },
      ],
    };
  }

  const visibleConditions: Prisma.MaterialWhereInput[] = [{ visibility: 'PUBLIC' }];
  if (reader.institutionId) {
    visibleConditions.push(
      { visibility: 'INSTITUTION', institutionId: reader.institutionId },
      {
        visibility: 'COURSE',
        institutionId: reader.institutionId,
        course: { is: { enrollments: { some: { userId: reader.clerkId } } } },
      },
      {
        visibility: 'SELECTED_STUDENTS',
        institutionId: reader.institutionId,
        selectedStudents: { some: { studentId: reader.clerkId, institutionId: reader.institutionId } },
      },
      { visibility: 'PRIVATE', institutionId: reader.institutionId, uploaderId: reader.clerkId },
      { visibility: 'COURSE', institutionId: reader.institutionId, uploaderId: reader.clerkId },
    );

    if (reader.role === 'LECTURER') {
      visibleConditions.push({
        visibility: 'COURSE',
        institutionId: reader.institutionId,
        course: { is: { createdBy: reader.clerkId } },
      });
    }

    if (reader.role === 'TUTOR') {
      visibleConditions.push(
        {
          visibility: 'COURSE',
          institutionId: reader.institutionId,
          course: { is: { tutor: { is: { userId: reader.id } } } },
        },
        {
          visibility: 'COURSE',
          institutionId: reader.institutionId,
          course: { is: { tutorSpecialties: { some: { tutor: { userId: reader.id } } } } },
        },
      );
    }
  }

  return {
    AND: [publishedMaterial, materialAvailableForReading, { OR: visibleConditions }],
  };
}

export function buildMaterialListWhere(
  reader: MaterialReader,
  filters: {
    query?: string;
    type?: MaterialType;
    courseId?: string;
    programmeId?: string;
    year?: number;
    tag?: string;
  },
): Prisma.MaterialWhereInput {
  const additional: Prisma.MaterialWhereInput[] = [];

  if (filters.query) {
    additional.push({
      OR: [
        { title: { contains: filters.query, mode: 'insensitive' } },
        { description: { contains: filters.query, mode: 'insensitive' } },
      ],
    });
  }
  if (filters.type) additional.push({ type: filters.type });
  if (filters.courseId) additional.push({ courseId: filters.courseId });
  if (filters.programmeId) additional.push({ programmeId: filters.programmeId });
  if (filters.year !== undefined) additional.push({ year: filters.year });
  if (filters.tag) additional.push({ tags: { some: { tag: { normalized: filters.tag.toLocaleLowerCase() } } } });

  return additional.length
    ? { AND: [buildMaterialVisibilityWhere(reader), ...additional] }
    : buildMaterialVisibilityWhere(reader);
}