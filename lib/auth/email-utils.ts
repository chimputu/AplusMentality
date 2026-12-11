/**
 * Detect synthetic/placeholder email addresses stored when a user record was
 * created without a real email (e.g. `user_...@account.invalid`).
 */
export function isPlaceholderEmail(email: string | null | undefined): boolean {
  if (!email) return true;
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !trimmed.includes('@')) return true;
  if (trimmed.endsWith('@account.invalid') || trimmed.endsWith('@account-deleted.invalid')) {
    return true;
  }
  if (/^user_[a-z0-9]+$/i.test(trimmed)) {
    return true;
  }
  return false;
}
