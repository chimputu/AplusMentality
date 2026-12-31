export interface ProgrammeLabelInput {
  name: string;
  shortName?: string | null;
  code?: string | null;
  faculty?: { name?: string | null } | null;
}

/**
 * Formats a programme option label with complete details so users never see
 * truncated abbreviations, missing context, or "(null)"/"(undefined)" codes.
 */
export function formatProgrammeLabel(programme: ProgrammeLabelInput): string {
  const name = programme.name.trim();
  const shortName = programme.shortName?.trim();
  const code = programme.code?.trim();
  const facultyName = programme.faculty?.name?.trim();

  const parts: string[] = [name];

  if (shortName && shortName.toLowerCase() !== name.toLowerCase()) {
    parts[0] = `${name} (${shortName})`;
  }

  if (code) {
    parts.push(`Code: ${code}`);
  }

  if (facultyName) {
    parts.push(facultyName);
  }

  return parts.join(' — ');
}
