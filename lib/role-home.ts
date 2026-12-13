import type { Role } from '@/generated/prisma/enums';

/** Canonical dashboard home path per role (mirrors proxy role routing). */
export function roleHomePath(role: Role | string | null | undefined): string {
  switch (role) {
    case 'TUTOR':
      return '/tutor';
    case 'LECTURER':
      return '/lecturer';
    case 'ADMIN':
    case 'SUPER_ADMIN':
      return '/admin';
    case 'STUDENT':
    default:
      return '/student';
  }
}

export function roleCoursesPath(role: Role | string | null | undefined): string {
  switch (role) {
    case 'TUTOR':
      return '/tutor/courses';
    case 'LECTURER':
      return '/lecturer/courses';
    case 'ADMIN':
    case 'SUPER_ADMIN':
      return '/admin/courses';
    case 'STUDENT':
    default:
      return '/student/courses';
  }
}
