import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { AnnouncementBody } from '../../lib/announcementRenderer';
import { SEOHead } from '../seo/SEOHead';
import { PortalModal } from './ui';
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

/**
 * Original two-tone DigiHust DH mark:
 * white D + teal H on dark, navy D + deep teal H on light (colored by --login-* variables).
 */
const DigiHustMarkSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 100 100"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M7 13H52C78 13 93 27 93 50C93 73 78 87 52 87V75C70 75 80 65 80 50C80 35 70 25 52 25H19L7 13Z"
      fill="var(--login-logo-d)"
    />
    <path
      d="M14 25L27 38V66L14 79V25ZM14 87L27 74V87H14ZM27 46H53V57H27V46ZM53 33H65V87H53V33Z"
      fill="var(--login-logo-h)"
    />
  </svg>
);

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
  const { theme, toggleTheme } = useTheme();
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

  // Public global announcements rendered quietly at bottom of left panel (up to 2)
  const globalAnnouncements = (announcements || [])
    .filter((a) => a && a.scope === 'global')
    .slice(0, 2);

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

  const illustrationSrc =
    theme === 'dark'
      ? '/images/portal/login-dark.webp'
      : '/images/portal/login-light.webp';

  const ThemeIcon = theme === 'light' ? Moon : Sun;

  return (
    <div className="dh-login dh-login-shell" data-login-theme={theme}>
      <SEOHead
        title="Sign in | DigiHust Portal"
        description="Internal access portal for DigiHust team members."
      />

      <div className="dh-login-grid">
        {/* Left Full-Bleed Art Panel (~56% desktop, ~38vh top banner with curved wave <900px) */}
        <aside className="dh-login-art" aria-label="DigiHust workspace">
          <div className="dh-login-mobile-topbar">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Switch theme"
              title="Switch theme"
              className="dh-login-mobile-theme-btn"
            >
              <ThemeIcon className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <Link to="/" className="dh-login-mobile-back">
              Back to website
            </Link>
          </div>

          <img
            src={illustrationSrc}
            width={1254}
            height={1254}
            alt=""
            aria-hidden="true"
            fetchPriority="high"
            decoding="async"
            className="dh-login-art__img"
          />
          <div className="dh-login-art__scrim" aria-hidden="true" />

          <div className="dh-login-art__footer">
            <h2 className="dh-login-art__title">Welcome back.</h2>
            <p className="dh-login-art__sub">Sign in to your DigiHust workspace.</p>

            {globalAnnouncements.length > 0 && (
              <div className="dh-login-ann-list" aria-label="Announcements">
                {globalAnnouncements.map((ann) => (
                  <div key={ann.id} className="dh-login-ann-item">
                    <div>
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
          </div>

          {/* Mobile bottom wave transition into form surface */}
          <svg
            viewBox="0 0 1440 72"
            preserveAspectRatio="none"
            className="dh-login-art__wave"
            aria-hidden="true"
          >
            <path
              d="M0,28 C360,72 1080,0 1440,36 L1440,72 L0,72 Z"
              fill="currentColor"
            />
          </svg>
        </aside>

        {/* Right Form Column (no card; fixed artwork-matched palette) */}
        <main className="dh-login-main">
          <div className="dh-login-topbar">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Switch theme"
              title="Switch theme"
              className="dh-login-theme-btn"
            >
              <ThemeIcon className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <Link to="/" className="dh-login-desktop-back">
              Back to website
            </Link>
          </div>

          <div className="dh-login-col-shell">
            <div className="dh-login-col-center">
              <DigiHustMarkSvg className="dh-login-logo" />

              <div>
                <h1 className="dh-login-title">Sign in</h1>
                <p className="dh-login-sub">
                  Use your DigiHust email and password.
                </p>
                {isUpgradedNotice && (
                  <p className="text-sm mt-2" style={{ color: 'var(--login-accent)' }}>
                    Password updated. Sign in with your new password.
                  </p>
                )}
              </div>

              <form onSubmit={handleLogin} className="dh-login-form">
                <div className="dh-login-fields">
                  <div>
                    <label htmlFor="portal-login-email" className="dh-login-label mb-1.5">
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
                      className={`dh-login-input ${
                        activeSignInError ? 'dh-login-input--error' : ''
                      }`}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label htmlFor="portal-login-password" className="dh-login-label">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={handleOpenResetModal}
                        className="dh-login-link"
                      >
                        Forgot password?
                      </button>
                    </div>

                    <div className="dh-login-pw-wrap">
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
                        className={`dh-login-input dh-login-input--password ${
                          activeSignInError ? 'dh-login-input--error' : ''
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="dh-login-pw-toggle"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <button type="submit" disabled={isLoggingIn} className="dh-login-submit">
                  {isLoggingIn ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign in</span>
                      <ArrowRight
                        className="w-4 h-4 dh-login-submit__arrow"
                        aria-hidden="true"
                      />
                    </>
                  )}
                </button>
              </form>

              {activeSignInError && (
                <p role="alert" className="dh-login-error-line">
                  {activeSignInError}
                </p>
              )}

              {showSyncError && (
                <p
                  role="alert"
                  className="dh-login-error-line flex flex-wrap items-center gap-x-2"
                >
                  <span>Could not reach the server.</span>
                  <button
                    type="button"
                    onClick={() => {
                      setHasAttemptedAction(true);
                      retryCloudSync();
                    }}
                    className="dh-login-link underline"
                  >
                    Try again
                  </button>
                </p>
              )}
            </div>

            <p className="dh-login-access-note">Need access? Ask your manager.</p>
          </div>
        </main>
      </div>

      {/* Password reset request modal */}
      <PortalModal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        labelledBy="portal-login-reset-modal-title"
        maxWidthClassName="max-w-md"
        panelClassName="!p-0 overflow-hidden"
      >
        <div
          className="dh-login p-6 sm:p-7 space-y-4"
          data-login-theme={theme}
          style={{
            backgroundColor: 'var(--login-modal-bg)',
            color: 'var(--login-text)',
          }}
        >
          <div
            className="flex items-center justify-between gap-3 pb-3 border-b"
            style={{ borderColor: 'var(--login-modal-border)' }}
          >
            <h2
              id="portal-login-reset-modal-title"
              className="text-base font-semibold"
              style={{ color: 'var(--login-text)' }}
            >
              Reset password
            </h2>
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="p-1.5 rounded-[8px] cursor-pointer"
              style={{ color: 'var(--login-muted)' }}
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {resetSentMessage ? (
            <div className="space-y-4 py-1 text-center">
              <CheckCircle2
                className="w-9 h-9 mx-auto"
                style={{ color: 'var(--login-accent)' }}
                aria-hidden="true"
              />
              <p className="text-sm" style={{ color: 'var(--login-text)' }}>
                {resetSentMessage}
              </p>
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="w-full h-10 rounded-[10px] text-sm font-medium cursor-pointer"
                style={{
                  backgroundColor: 'var(--login-accent)',
                  color: 'var(--login-on-accent)',
                }}
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSendResetLink} className="space-y-4">
              <p className="text-sm" style={{ color: 'var(--login-muted)' }}>
                Enter your email address to receive a password reset link.
              </p>

              <div>
                <label htmlFor="portal-reset-email" className="dh-login-label mb-1.5">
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
                <p role="alert" className="dh-login-error-line">
                  {resetError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setResetModalOpen(false)}
                  className="px-4 h-9 rounded-[8px] border text-sm font-medium cursor-pointer"
                  style={{
                    borderColor: 'var(--login-input-border)',
                    color: 'var(--login-muted)',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="inline-flex items-center gap-1.5 px-4 h-9 rounded-[8px] text-sm font-medium cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--login-accent)',
                    color: 'var(--login-on-accent)',
                  }}
                >
                  {resetLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  <span>{resetLoading ? 'Sending...' : 'Send link'}</span>
                  {!resetLoading && <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
                </button>
              </div>
            </form>
          )}
        </div>
      </PortalModal>
    </div>
  );
};
