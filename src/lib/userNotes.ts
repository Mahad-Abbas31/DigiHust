import type { UserNote, UserNoteKind } from '../types';

export const USER_NOTE_BODY_MIN = 1;
export const USER_NOTE_BODY_MAX = 2000;
export const USER_NOTE_FETCH_LIMIT = 100;

export const USER_NOTE_KINDS: readonly UserNoteKind[] = [
  'message',
  'motivation',
  'warning',
] as const;

export const USER_NOTE_KIND_OPTIONS: ReadonlyArray<{
  value: UserNoteKind;
  label: string;
}> = [
  { value: 'message', label: 'Message' },
  { value: 'motivation', label: 'Encouragement' },
  { value: 'warning', label: 'Warning' },
];

export interface UserNotesResult<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
  code?: string;
  notesAvailable?: boolean;
}

export interface ValidatedUserNoteInput {
  targetUserId: string;
  kind: UserNoteKind;
  body: string;
}

export type NoteValidationResult =
  | { ok: true; value: ValidatedUserNoteInput }
  | { ok: false; error: string; code: string };

export function getUserNoteKindLabel(kind?: UserNoteKind | string | null): string {
  if (kind === 'motivation') return 'Encouragement';
  if (kind === 'warning') return 'Warning';
  return 'Message';
}

export function getUserNoteBadgeStyle(kind?: UserNoteKind | string | null): {
  backgroundColor: string;
  color: string;
  borderColor: string;
} {
  if (kind === 'warning') {
    return {
      backgroundColor: 'var(--p-warning-soft)',
      color: 'var(--p-warning)',
      borderColor: 'var(--p-warning-border)',
    };
  }
  if (kind === 'motivation') {
    return {
      backgroundColor: 'var(--p-success-soft)',
      color: 'var(--p-success)',
      borderColor: 'var(--p-success-border)',
    };
  }
  return {
    backgroundColor: 'var(--p-surface-subtle)',
    color: 'var(--p-text-2)',
    borderColor: 'var(--p-border)',
  };
}

export function validateUserNoteInput(input: {
  targetUserId?: string | null;
  kind?: string | null;
  body?: string | null;
}): NoteValidationResult {
  const targetUserId = typeof input.targetUserId === 'string' ? input.targetUserId.trim() : '';
  if (!targetUserId) {
    return { ok: false, error: 'Missing recipient user.', code: 'VALIDATION_TARGET' };
  }

  const rawKind = typeof input.kind === 'string' ? input.kind.trim() : 'message';
  if (!USER_NOTE_KINDS.includes(rawKind as UserNoteKind)) {
    return { ok: false, error: 'Choose Message, Encouragement, or Warning.', code: 'VALIDATION_KIND' };
  }

  const trimmedBody = typeof input.body === 'string' ? input.body.trim() : '';
  if (trimmedBody.length < USER_NOTE_BODY_MIN) {
    return { ok: false, error: 'Write a note before sending.', code: 'VALIDATION_EMPTY' };
  }
  if (trimmedBody.length > USER_NOTE_BODY_MAX) {
    return {
      ok: false,
      error: `Note must be ${USER_NOTE_BODY_MAX} characters or fewer.`,
      code: 'VALIDATION_TOO_LONG',
    };
  }

  return {
    ok: true,
    value: {
      targetUserId,
      kind: rawKind as UserNoteKind,
      body: trimmedBody,
    },
  };
}

export function isMissingUserNotesTableError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  if (error.code === '42P01' || error.code === 'PGRST205') return true;
  if (typeof error.message === 'string') {
    return (
      /relation .*user_notes.* does not exist/i.test(error.message) ||
      /relation .* does not exist/i.test(error.message) ||
      /could not find the table .*user_notes/i.test(error.message)
    );
  }
  return false;
}

export function isMissingUserNotesRpcError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  if (error.code === '42883' || error.code === 'PGRST202') return true;
  if (isMissingUserNotesTableError(error)) return true;
  if (typeof error.message === 'string') {
    return /could not find the function .*mark_user_note_read/i.test(error.message);
  }
  return false;
}

export function mapUserNoteFromDb(row: any): UserNote {
  const kind: UserNoteKind =
    row?.kind === 'motivation' || row?.kind === 'warning' ? row.kind : 'message';
  return {
    id: String(row?.id || ''),
    targetUserId: String(row?.target_user_id || ''),
    authorUserId: String(row?.author_user_id || ''),
    authorName: String(row?.author_name || 'Management'),
    kind,
    body: String(row?.body || ''),
    readAt: row?.read_at ? String(row.read_at) : null,
    createdAt: String(row?.created_at || new Date().toISOString()),
  };
}
