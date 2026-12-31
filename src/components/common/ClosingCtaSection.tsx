import React from 'react';
import { LavaProposalButton } from '../ui/LavaProposalButton';
import { PageHeading } from '../ui/PageHeading';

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
  descriptionClassName = '',
}) => {
  return (
    <section className="bg-[var(--bg-page)] py-20 px-6 lg:px-8 border-t border-[var(--border-subtle)] text-center">
      <div className="max-w-3xl mx-auto">
        <PageHeading
          as="h2"
          title={heading}
          subtitle={description}
          subtitleClassName={descriptionClassName}
          className="mb-8"
        />
        <div className="inline-block">
          <LavaProposalButton to={to} label={buttonLabel} />
        </div>
      </div>
    </section>
  );
};
