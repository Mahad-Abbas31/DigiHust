import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { validatePassword } from '../../lib/passwordPolicy';
import { PortalModal } from './ui';

export const ForcePasswordReset: React.FC = () => {
  const { currentUser, changePassword } = useApp();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const check = validatePassword(newPassword);
    if (!check.valid) {
      setError(check.error || 'Invalid password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    const res = await changePassword(newPassword);
    if (!res.success && res.error) {
      setError(res.error);
    }
  };

  if (!currentUser) return null;

  return (
    <PortalModal
      open
      closeOnBackdrop={false}
      closeOnEscape={false}
      labelledBy="force-password-reset-title"
      maxWidthClassName="max-w-md"
      panelClassName="p-6 sm:p-10"
    >
      <h2
        id="force-password-reset-title"
        className="font-display font-extrabold text-2xl text-[var(--text-heading)] mb-1.5"
      >
        Set Permanent Password
      </h2>
        <p className="text-xs text-[var(--text-body)] mb-6">
          Welcome to DigiHust, <strong className="text-[var(--text-heading)]">{currentUser.name}</strong> (<span className="font-mono text-[var(--brand-teal)]">{currentUser.memberId}</span>). Because this is your first time logging in with a temporary password, you must establish a permanent password before continuing.
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-[var(--p-danger-soft)] border border-[var(--p-danger-border)] text-[var(--p-status-danger)] text-xs font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              New Permanent Password
            </label>
            <div className="relative">
              <input
                type={showNewPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 chars, letters & numbers"
                required
                className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 pr-14 py-2.5 text-sm text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                className="absolute right-3 top-2.5 text-[var(--text-muted)] hover:text-[var(--text-heading)] px-1 text-xs font-medium rounded cursor-pointer"
                aria-label={showNewPassword ? 'Hide password' : 'Show password'}
              >
                {showNewPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Confirm Permanent Password
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                required
                className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 pr-14 py-2.5 text-sm text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-2.5 text-[var(--text-muted)] hover:text-[var(--text-heading)] px-1 text-xs font-medium rounded cursor-pointer"
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
              >
                {showConfirmPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white font-bold text-sm shadow-md transition-all flex items-center justify-center mt-4 cursor-pointer"
          >
            Save & Enter Workspace
          </button>
        </form>
    </PortalModal>
  );
};
