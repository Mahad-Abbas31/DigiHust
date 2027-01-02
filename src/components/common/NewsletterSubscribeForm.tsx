import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { dbService } from '../../lib/dbService';
import './NewsletterSubscribeForm.css';

export interface NewsletterSubscribeFormProps {
  variant?: 'footer' | 'card';
  placeholder?: string;
  submitLabel?: string;
  submittingLabel?: string;
  privacyNote?: string;
  inputAriaLabel?: string;
  successTitle?: string;
  successSubtitle?: string;
  anotherEmailLabel?: string;
}

export const NewsletterSubscribeForm: React.FC<NewsletterSubscribeFormProps> = ({
  variant = 'footer',
  placeholder = 'Enter your email',
  submitLabel = 'Subscribe',
  submittingLabel = 'Subscribing...',
  privacyNote,
  inputAriaLabel = 'Email address for newsletter',
  successTitle = "You're subscribed! Thank you.",
  successSubtitle = 'Welcome to DigiHust engineering playbooks & insights.',
  anotherEmailLabel = 'Subscribe another email',
}) => {
  const [email, setEmail] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (honeypot) return;
    const clean = email.trim().toLowerCase();
    if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setStatus('error');
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setStatus('loading');
    setErrorMessage('');

    try {
      const res = await dbService.subscribeNewsletter(clean);
      if (res.success) {
        setStatus('success');
        setEmail('');
      } else {
        setStatus('error');
        setErrorMessage(res.error || 'Failed to subscribe. Please try again.');
      }
    } catch {
      setStatus('error');
      setErrorMessage('An unexpected error occurred. Please try again.');
    }
  };

  if (variant === 'card') {
    return status === 'success' ? (
      <div className="dh-nl-card__success" role="status">
        <div className="dh-nl-card__success-head">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-500" aria-hidden="true" />
          <span>{successTitle}</span>
        </div>
        <p className="dh-nl-card__success-sub">{successSubtitle}</p>
        <button
          type="button"
          onClick={() => setStatus('idle')}
          className="dh-nl-card__reset"
        >
          {anotherEmailLabel}
        </button>
      </div>
    ) : (
      <form onSubmit={handleSubmit} className="dh-nl-card">
        <div className="hidden" aria-hidden="true">
          <input
            type="text"
            name="hp_email_catch"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        <div className="dh-nl-card__row">
          <input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (status === 'error') setStatus('idle');
            }}
            placeholder={placeholder}
            required
            aria-label={inputAriaLabel}
            className="dh-nl-card__input"
          />
          <button
            type="submit"
            disabled={status === 'loading'}
            className="dh-nl-card__submit"
          >
            {status === 'loading' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                <span>{submittingLabel}</span>
              </>
            ) : (
              <>
                <span>{submitLabel}</span>
                <ArrowRight className="w-4 h-4 shrink-0 dh-nl-card__arrow" aria-hidden="true" />
              </>
            )}
          </button>
        </div>

        {status === 'error' && (
          <p className="dh-nl-card__error" role="alert">
            {errorMessage}
          </p>
        )}

        {privacyNote && <p className="dh-nl-card__privacy">{privacyNote}</p>}
      </form>
    );
  }

  return status === 'success' ? (
    <div className="space-y-1.5 py-1">
      <div className="flex items-center space-x-2 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
        <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-500" />
        <span>{successTitle}</span>
      </div>
      <p className="text-[11px] text-[var(--text-muted)] leading-tight">
        {successSubtitle}
      </p>
      <button
        type="button"
        onClick={() => setStatus('idle')}
        className="text-[10px] text-[var(--brand-teal-text)] hover:underline font-semibold cursor-pointer inline-block"
      >
        {anotherEmailLabel}
      </button>
    </div>
  ) : (
    <form onSubmit={handleSubmit} className="space-y-2 pt-1">
      <div className="hidden" aria-hidden="true">
        <input
          type="text"
          name="hp_email_catch"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
        />
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (status === 'error') setStatus('idle');
          }}
          placeholder={placeholder}
          required
          aria-label={inputAriaLabel}
          className="flex-1 px-3 py-2 text-xs rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-heading)] placeholder-[var(--text-dim)] focus:outline-none focus:border-[#1F7A8C] dark:focus:border-[#22A0B4]"
        />
        <button
          type="submit"
          disabled={status === 'loading'}
          className="px-4 py-2 text-xs font-bold rounded-xl bg-[#1F7A8C] hover:bg-[#186473] dark:bg-[var(--dh-primary)] dark:hover:bg-[var(--dh-primary-hover)] text-white dark:text-[var(--dh-primary-contrast)] transition-colors duration-180 flex items-center justify-center space-x-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
        >
          {status === 'loading' ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{submittingLabel}</span>
            </>
          ) : (
            <>
              <span>{submitLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>
      {status === 'error' && (
        <p className="text-[11px] text-rose-500 font-medium">{errorMessage}</p>
      )}
    </form>
  );
};
