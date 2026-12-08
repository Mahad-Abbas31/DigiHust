// R2f (A5 follow-up): Email validation matching public.users.users_email_format_chk.

export const MEMBER_EMAIL_REGEX =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export function normalizeMemberEmail(raw: string): string {
  return String(raw || '').trim().toLowerCase();
}

export function validateMemberEmail(raw: string): { valid: boolean; email: string; error?: string } {
  const email = normalizeMemberEmail(raw);
  if (!email) {
    return { valid: false, email, error: 'Email address is required.' };
  }
  if (email.length > 254 || !MEMBER_EMAIL_REGEX.test(email)) {
    return { valid: false, email, error: 'Please enter a valid email address (e.g. name@domain.com).' };
  }
  return { valid: true, email };
}
