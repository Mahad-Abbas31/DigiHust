import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AnnouncementBody } from '../../lib/announcementRenderer';
import { SEOHead } from '../seo/SEOHead';
import { PortalModal } from './ui';
import logoImg from '../../assets/logo.png';
import './PortalLogin.css';

function formatAnnouncementDate(raw?: string): string {
  if (!raw) return 'Recent';
  const parsed = Date.parse(raw);
  if (!Number.isFinite(parsed)) return 'Recent';
  return new Date(parsed).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export const PortalLogin: React.FC = () => {
  const {
    loginWithEmail,
    isAuthenticated,
    authLoading,
    authError,
    cloudSyncStatus,
    retryCloudSync,
    currentUser,
    announcements,
    requestPasswordReset,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as any)?.from?.pathname || '/portal/dashboard';
  const isUpgradedNotice =
    new URLSearchParams(location.search).get('upgraded') === 'true';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [hasAttemptedAction, setHasAttemptedAction] = useState(false);

  // Public global announcements for the left brand panel (up to 2)
  const globalAnnouncements = (announcements || [])
    .filter((a) => a && a.scope === 'global')
    .slice(0, 2);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.classList.add('dh-portal-body');
    return () => {
      document.body.classList.remove('dh-portal-body');
    };
  }, []);

  useEffect(() => {
    if (!authLoading && isAuthenticated && currentUser) {
      navigate(from, { replace: true });
    }
  }, [authLoading, isAuthenticated, currentUser, navigate, from]);

  // Forgot password modal state
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetSentMessage, setResetSentMessage] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setHasAttemptedAction(true);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage('Enter a valid email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Enter your password.');
      return;
    }

    setIsLoggingIn(true);
    try {
      const res = await loginWithEmail(cleanEmail, password);
      if (res.success) {
        navigate(from, { replace: true });
      } else {
        setErrorMessage(res.error || 'Email or password is incorrect.');
      }
    } catch {
      if (cloudSyncStatus !== 'error') {
        setErrorMessage('Could not sign in. Try again.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleOpenResetModal = () => {
    setResetModalOpen(true);
    setResetError('');
    setResetSentMessage('');
    if (email && email.includes('@')) {
      setResetEmail(email);
    }
  };

  const handleSendResetLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError('');
    const cleanEmail = resetEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setResetError('Enter a valid email address.');
      return;
    }

    setResetLoading(true);
    try {
      const res = await requestPasswordReset(cleanEmail);
      if (res.success) {
        setResetSentMessage(res.message);
      } else {
        setResetError(res.message || 'Could not send reset link.');
      }
    } catch {
      setResetError('Could not send reset link. Try again.');
    } finally {
      setResetLoading(false);
    }
  };

  const activeSignInError = errorMessage || authError || '';
  const showSyncError =
    !activeSignInError && hasAttemptedAction && cloudSyncStatus === 'error';

  return (
    <div className="dh-portal-shell dh-login-shell">
      <SEOHead
        title="Sign in | DigiHust Portal"
        description="Internal access portal for DigiHust team members."
      />

      <div className="dh-login-grid">
        {/* Left brand panel (slim header on mobile, 45% split panel on desktop) */}
        <aside className="dh-login-brand" aria-label="DigiHust workspace">
          <div className="dh-login-brand__top">
            <img
              src={logoImg}
              alt="DigiHust"
              className="dh-login-brand__logo"
            />
            <span className="dh-login-brand__name">DigiHust</span>
          </div>

          <Link to="/" className="dh-login-mobile-back">
            Back to website
          </Link>

          <div className="dh-login-brand__bottom">
            {globalAnnouncements.length > 0 && (
              <div className="dh-login-ann-list" aria-label="Announcements">
                {globalAnnouncements.map((ann) => (
                  <div key={ann.id} className="dh-login-ann-item">
                    <div className="dh-login-ann-item__head">
                      <span className="dh-login-ann-item__title">{ann.title}</span>
                      <span className="dh-login-ann-item__date">
                        {formatAnnouncementDate(ann.postedAt || ann.createdAt)}
                      </span>
                    </div>
                    {(ann.content || ann.body) && (
                      <AnnouncementBody
                        text={ann.content || ann.body || ''}
                        className="dh-login-ann-item__body"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            <p className="text-sm" style={{ color: 'var(--p-login-panel-muted)' }}>
              Sign in to your DigiHust workspace.
            </p>
          </div>
        </aside>

        {/* Right sign-in column */}
        <main className="dh-login-main">
          <Link to="/" className="dh-login-desktop-back">
            Back to website
          </Link>

          <div className="dh-login-form-wrap">
            <div className="mb-7">
              <h1
                className="text-2xl font-semibold tracking-tight"
                style={{ color: 'var(--portal-text)' }}
              >
                Sign in
              </h1>
              <p className="text-sm mt-1.5" style={{ color: 'var(--portal-text-muted)' }}>
                Use your DigiHust email and password.
              </p>
              {isUpgradedNotice && (
                <p className="text-sm mt-2" style={{ color: 'var(--p-status-active)' }}>
                  Password updated. Sign in with your new password.
                </p>
              )}
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="portal-login-email"
                  className="block text-[14px] font-medium mb-1.5"
                  style={{ color: 'var(--portal-text)' }}
                >
                  Email
                </label>
                <input
                  id="portal-login-email"
                  type="email"
                  autoComplete="username"
                  autoFocus
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder="you@digihust.tech"
                  className="dh-login-input"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="portal-login-password"
                    className="block text-[14px] font-medium"
                    style={{ color: 'var(--portal-text)' }}
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={handleOpenResetModal}
                    className="text-[13px] font-medium hover:underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] rounded"
                    style={{ color: 'var(--portal-accent-text, var(--portal-accent))' }}
                  >
                    Forgot password?
                  </button>
                </div>

                <div className="relative">
                  <input
                    id="portal-login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMessage) setErrorMessage('');
                    }}
                    placeholder="Enter your password"
                    className="dh-login-input dh-login-input--password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center rounded-[8px] cursor-pointer hover:bg-[var(--p-row-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                    style={{ color: 'var(--portal-text-muted)' }}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={isLoggingIn} className="dh-login-submit mt-2">
                {isLoggingIn && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{isLoggingIn ? 'Signing in...' : 'Sign in'}</span>
              </button>
            </form>

            {activeSignInError && (
              <p
                role="alert"
                className="mt-3 text-sm"
                style={{ color: 'var(--p-status-danger)' }}
              >
                {activeSignInError}
              </p>
            )}

            {showSyncError && (
              <p
                role="alert"
                className="mt-3 text-sm flex flex-wrap items-center gap-x-2"
                style={{ color: 'var(--p-status-danger)' }}
              >
                <span>Could not reach the server.</span>
                <button
                  type="button"
                  onClick={() => {
                    setHasAttemptedAction(true);
                    retryCloudSync();
                  }}
                  className="font-medium underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] rounded"
                  style={{ color: 'var(--portal-accent-text, var(--portal-accent))' }}
                >
                  Try again
                </button>
              </p>
            )}
          </div>
        </main>
      </div>

      {/* Password reset request modal */}
      <PortalModal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        labelledBy="portal-login-reset-modal-title"
        maxWidthClassName="max-w-md"
        panelClassName="p-6 sm:p-7 space-y-4"
      >
        <div
          className="flex items-center justify-between gap-3 pb-3 border-b"
          style={{ borderColor: 'var(--portal-border)' }}
        >
          <h2
            id="portal-login-reset-modal-title"
            className="text-base font-semibold"
            style={{ color: 'var(--portal-text)' }}
          >
            Reset password
          </h2>
          <button
            type="button"
            onClick={() => setResetModalOpen(false)}
            className="p-1.5 rounded-[8px] cursor-pointer hover:bg-[var(--p-row-hover)]"
            style={{ color: 'var(--portal-text-muted)' }}
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {resetSentMessage ? (
          <div className="space-y-4 py-1 text-center">
            <CheckCircle2
              className="w-9 h-9 mx-auto"
              style={{ color: 'var(--p-status-active)' }}
              aria-hidden="true"
            />
            <p className="text-sm" style={{ color: 'var(--portal-text-secondary)' }}>
              {resetSentMessage}
            </p>
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="w-full h-10 rounded-[8px] text-sm font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--portal-accent)',
                color: 'var(--portal-accent-contrast)',
              }}
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSendResetLink} className="space-y-4">
            <p className="text-sm" style={{ color: 'var(--portal-text-muted)' }}>
              Enter your email address to receive a password reset link.
            </p>

            <div>
              <label
                htmlFor="portal-reset-email"
                className="block text-[14px] font-medium mb-1.5"
                style={{ color: 'var(--portal-text)' }}
              >
                Email
              </label>
              <input
                id="portal-reset-email"
                type="email"
                autoComplete="email"
                required
                value={resetEmail}
                onChange={(e) => {
                  setResetEmail(e.target.value);
                  if (resetError) setResetError('');
                }}
                placeholder="you@digihust.tech"
                className="dh-login-input"
              />
            </div>

            {resetError && (
              <p role="alert" className="text-sm" style={{ color: 'var(--p-status-danger)' }}>
                {resetError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="px-4 h-9 rounded-[8px] border text-sm font-medium cursor-pointer hover:bg-[var(--p-row-hover)]"
                style={{
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-text-secondary)',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={resetLoading}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-[8px] text-sm font-medium cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--portal-accent)',
                  color: 'var(--portal-accent-contrast)',
                }}
              >
                {resetLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                <span>{resetLoading ? 'Sending...' : 'Send link'}</span>
                {!resetLoading && <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
              </button>
            </div>
          </form>
        )}
      </PortalModal>
    </div>
  );
};
