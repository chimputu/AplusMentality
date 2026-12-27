// lib/auth/profile-name.ts
// Detect auto-generated / placeholder user names (e.g. "user_1793666163753")
// so students are prompted to set their real name before enrolling or taking assessments.

export const REAL_NAME_REQUIRED_CODE = 'REAL_NAME_REQUIRED';

export const REAL_NAME_ENROLL_MESSAGE =
  'Please update your real name in your Profile before enrolling in a course.';

export const REAL_NAME_ASSESSMENT_MESSAGE =
  'Please update your real name in your Profile before taking an assessment.';

const PLACEHOLDER_PATTERNS = [
  /^user_[a-z0-9]{5,}$/i,
  /^user[\s-]?\d{5,}$/i,
  /^temp(?:orary)?[\s_-]?\d*$/i,
  /^student[\s_-]?\d{4,}$/i,
];

export function isPlaceholderName(value: string | null | undefined): boolean {
  if (!value || typeof value !== 'string') return true;
  const trimmed = value.trim();
  if (trimmed.length === 0) return true;
  return PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export function needsRealName(user: {
  name?: string | null;
  firstName?: string | null;
  email?: string | null;
}): boolean {
  const hasRealFullName = !isPlaceholderName(user.name);
  const hasRealFirstName = !isPlaceholderName(user.firstName);

  if (hasRealFullName || hasRealFirstName) {
    return false;
  }

  return true;
}
