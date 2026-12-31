import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, ArrowRight, RefreshCw, ShieldCheck } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import {
  validatePassword,
  PASSWORD_MIN_LENGTH,
  GENERIC_RESET_MESSAGE,
  requestSupabasePasswordReset,
} from '../../lib/passwordPolicy';
import { SEOHead } from '../seo/SEOHead';

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sessionActive, setSessionActive] = useState<boolean | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [success, setSuccess] = useState(false);

  // New recovery link request state (for expired links)
  const [requestEmail, setRequestEmail] = useState('');
  const [requestSent, setRequestSent] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [requestLoading, setRequestLoading] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setSessionActive(false);
      setErrorMessage('Authentication service unavailable. Please try again shortly.');
      return;
    }

    const sb = supabase;
    let cancelled = false;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;

    // Detect Supabase error params in query string or URL hash (expired/used links)
    const rawHash = typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '') : '';
    const hashParams = new URLSearchParams(rawHash);
    if (
      searchParams.get('error') ||
      searchParams.get('error_code') ||
      hashParams.get('error') ||
      hashParams.get('error_code')
    ) {
      setSessionActive(false);
      return;
    }

    // Listen for PASSWORD_RECOVERY / recovery sign-in event
    const { data: authListener } = sb.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
        setSessionActive(true);
        setErrorMessage('');
      }
    });

    const initRecoverySession = async () => {
      const tokenHash = searchParams.get('token_hash');
      const recoveryType = searchParams.get('type');
      if (tokenHash && (recoveryType === 'recovery' || recoveryType === 'invite')) {
        const { data, error } = await sb.auth.verifyOtp({
          token_hash: tokenHash,
          type: recoveryType,
        });
        if (!cancelled) {
          setSessionActive(!error && Boolean(data.session));
        }
        return;
      }

      const {
        data: { session },
      } = await sb.auth.getSession();
      if (cancelled) return;
      if (session) {
        setSessionActive(true);
      } else {
        // Allow brief timeout for hash/code exchange before marking link expired
        fallbackTimer = setTimeout(() => {
          if (!cancelled) {
            setSessionActive((prev) => (prev === null ? false : prev));
          }
        }, 1500);
      }
    };

    initRecoverySession();

    return () => {
      cancelled = true;
      if (fallbackTimer) clearTimeout(fallbackTimer);
      authListener.subscription.unsubscribe();
    };
  }, [searchParams]);

  // Password strength calculation
  const getPasswordStrength = (pwd: string) => {
    let score = 0;
    if (pwd.length >= PASSWORD_MIN_LENGTH) score += 30;
    if (pwd.length >= 12) score += 20;
    if (/[A-Za-z]/.test(pwd) && /\d/.test(pwd)) score += 30;
    if (/[^A-Za-z0-9]/.test(pwd)) score += 20;
    return Math.min(score, 100);
  };

  const strengthScore = getPasswordStrength(password);
  const policyCheck = validatePassword(password);
  const isPasswordValid = policyCheck.valid;
  const isMatch = password === confirmPassword && confirmPassword.length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const check = validatePassword(password);
    if (!check.valid) {
      setErrorMessage(check.error || 'Password does not meet security requirements.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    if (!supabase) return;

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      if (data.user?.id) {
        try {
          await supabase
            .from('users')
            .update({ is_first_login: false, updated_at: new Date().toISOString() })
            .eq('auth_user_id', data.user.id);
        } catch {
          // Ignore if unlinked or RLS restricts direct column update
        }
      }

      // Call mark_migration_complete security-definer RPC
      try {
        await supabase.rpc('mark_migration_complete');
      } catch {
        // Optional migration helper RPC
      }

      await supabase.auth.signOut().catch(() => {});

      setSuccess(true);
      setTimeout(() => {
        navigate('/portal/login?upgraded=true');
      }, 2500);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to update password. Please request a new recovery link.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestNewLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setRequestError('');
    setRequestLoading(true);
    try {
      const res = await requestSupabasePasswordReset(
        isSupabaseConfigured ? supabase : null,
        requestEmail,
        `${window.location.origin}/reset-password`
      );
      if (res.success) {
        setRequestSent(true);
      } else {
        setRequestError(res.message);
      }
    } finally {
      setRequestLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-body)] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <SEOHead title="Set New Password | DigiHust Account Security" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="text-center">
          <Link to="/" className="inline-block text-2xl font-black tracking-tight text-[var(--text-heading)]">
            Digi<span className="text-[var(--brand-teal)]">Hust</span>
          </Link>
          <div className="mt-2 flex items-center justify-center space-x-1.5 text-xs text-[var(--text-muted)] font-medium">
            <ShieldCheck className="w-4 h-4 text-[var(--brand-teal)]" />
            <span>Account Security</span>
          </div>
        </div>

        <div className="mt-8 bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-2xl p-6 sm:p-8 shadow-sm">
          {success ? (
            <div className="text-center py-4 space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-[var(--text-heading)]">Password Updated Successfully</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Your new password has been saved. Redirecting to login...
              </p>
              <div className="pt-2">
                <Link
                  to="/portal/login"
                  className="inline-flex items-center space-x-1.5 text-xs font-bold text-[var(--brand-teal)] hover:underline"
                >
                  <span>Go to Login Now</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ) : sessionActive === null ? (
            <div className="text-center py-8 space-y-3">
              <RefreshCw className="w-6 h-6 text-[var(--brand-teal)] animate-spin mx-auto" />
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Verifying your recovery link...
              </p>
            </div>
          ) : sessionActive === false ? (
            <div className="space-y-4 text-center py-2">
              <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-[var(--text-heading)]">This link has expired or has already been used</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Recovery links expire after use or timeout. Enter your email below to receive a new link.
              </p>

              {requestError && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-400">
                  {requestError}
                </div>
              )}

              {requestSent ? (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs text-emerald-400">
                  {GENERIC_RESET_MESSAGE}
                </div>
              ) : (
                <form onSubmit={handleRequestNewLink} className="space-y-3 pt-2 text-left">
                  <div>
                    <label className="block text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">
                      Registered Email
                    </label>
                    <input
                      type="email"
                      required
                      value={requestEmail}
                      onChange={(e) => setRequestEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={requestLoading}
                    className="w-full py-2.5 px-4 rounded-xl bg-[var(--dh-primary)] hover:bg-[var(--dh-primary-hover)] text-[var(--dh-primary-contrast)] text-xs font-bold transition-colors disabled:opacity-50"
                  >
                    {requestLoading ? 'Sending...' : 'Send New Reset Link'}
                  </button>
                </form>
              )}

              <div className="pt-2 border-t border-[var(--border-subtle)]">
                <Link to="/portal/login" className="text-xs text-[var(--text-muted)] hover:text-[var(--text-heading)]">
                  Return to Portal Login
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-[var(--text-heading)]">Set Your New Password</h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Use at least {PASSWORD_MIN_LENGTH} characters including both letters and numbers.
                </p>
              </div>

              {errorMessage && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-start space-x-2 text-xs text-rose-400">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">
                    New Password (min {PASSWORD_MIN_LENGTH} chars) *
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-[11px] text-[var(--brand-teal)] hover:underline flex items-center space-x-1"
                  >
                    {showPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    <span>{showPassword ? 'Hide' : 'Show'}</span>
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={PASSWORD_MIN_LENGTH}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 chars, letters & numbers"
                    className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                  />
                  <Lock className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-3" />
                </div>

                {/* Password strength meter */}
                {password.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <div className="h-1.5 w-full bg-[var(--bg-subtle)] rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          strengthScore < 50
                            ? 'bg-rose-500'
                            : strengthScore < 80
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${strengthScore}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-[var(--text-muted)]">
                      <span>{isPasswordValid ? '✓ Meets password policy' : 'Min 8 chars, letters + numbers'}</span>
                      <span className="font-semibold">
                        {strengthScore < 50 ? 'Weak' : strengthScore < 80 ? 'Good' : 'Strong'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">
                  Confirm Password *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={PASSWORD_MIN_LENGTH}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                  />
                  <Lock className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-3" />
                </div>
                {confirmPassword.length > 0 && (
                  <p className={`text-[10px] mt-1 ${isMatch ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {isMatch ? '✓ Passwords match' : 'Passwords do not match'}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-2.5 px-4 rounded-xl bg-[var(--dh-primary)] hover:bg-[var(--dh-primary-hover)] text-[var(--dh-primary-contrast)] text-xs font-bold shadow-sm transition-all disabled:opacity-50 flex items-center justify-center space-x-1.5 cursor-pointer"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving Password...</span>
                  </>
                ) : (
                  <>
                    <span>Confirm &amp; Update Password</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
