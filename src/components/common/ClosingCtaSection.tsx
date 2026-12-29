import React from 'react';
import { LavaProposalButton } from '../ui/LavaProposalButton';

export interface ClosingCtaSectionProps {
  heading?: string;
  description?: string;
  buttonLabel?: string;
  to?: string;
  descriptionClassName?: string;
}

/**
 * Shared closing CTA band rendered above the footer on public pages.
 */
export const ClosingCtaSection: React.FC<ClosingCtaSectionProps> = ({
  heading = 'Ready to Build Your Digital Solution?',
  description = 'Contact our team with your specifications to receive a scoped estimate and timeline.',
  buttonLabel = 'Start a Project',
  to = '/contact',
  descriptionClassName = 'text-[var(--text-muted)] mb-8 max-w-md mx-auto',
}) => {
  return (
    <section className="bg-[var(--bg-page)] py-20 px-6 lg:px-8 border-t border-[var(--border-subtle)] text-center">
      <h2 className="font-display font-extrabold text-3xl text-[var(--text-heading)] mb-4">
        {heading}
      </h2>
      <p className={descriptionClassName}>
        {description}
      </p>
      <div className="inline-block">
        <LavaProposalButton to={to} label={buttonLabel} />
      </div>
    </section>
  );
};
