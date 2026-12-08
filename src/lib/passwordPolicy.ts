// Shared password rules used across Forced Reset, Supabase Recovery (/reset-password),
// and changePassword so UI validation stays consistent with dashboard policy.

export const PASSWORD_MIN_LENGTH = 8;

export const GENERIC_RESET_MESSAGE =
  'If an account exists for that email address, a password reset link has been sent. Please check your inbox and spam folder.';

const COMMON_PASSWORDS = new Set([
  'password',
  'password1',
  'password123',
  '12345678',
  '123456789012',
  'digihust@2026',
  'qwerty123',
]);

export function validatePassword(password: string): { valid: boolean; error?: string } {
  if (!password || password.length < PASSWORD_MIN_LENGTH) {
    return { valid: false, error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.` };
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return { valid: false, error: 'Password must include both letters and numbers.' };
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase().trim())) {
    return { valid: false, error: 'Please choose a stronger password that is not easily guessable.' };
  }
  return { valid: true };
}

export interface PasswordResetAuthClient {
  auth: {
    resetPasswordForEmail: (
      email: string,
      options?: { redirectTo?: string }
    ) => Promise<{ data?: unknown; error?: unknown }>;
  };
}

export async function requestSupabasePasswordReset(
  client: PasswordResetAuthClient | null,
  email: string,
  redirectTo: string
): Promise<{ success: boolean; message: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { success: false, message: 'Please enter a valid email address.' };
  }
  if (!client) {
    return {
      success: false,
      message: 'Authentication service is unavailable. Please try again shortly.',
    };
  }
  try {
    await client.auth.resetPasswordForEmail(cleanEmail, { redirectTo });
  } catch {
    // Swallow errors so existing and unknown emails always return an identical response.
  }
  return { success: true, message: GENERIC_RESET_MESSAGE };
}

