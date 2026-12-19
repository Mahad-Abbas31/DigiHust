import React from 'react';
import { motion } from 'framer-motion';
import { Briefcase, ArrowRight } from 'lucide-react';
import { SEOHead } from '../seo/SEOHead';
import { useApp } from '../../context/AppContext';
import { CareerJob, SiteCareersContent } from '../../types';
import { getContactInfo, getGmailComposeUrl } from '../../lib/contactInfo';

// Admin-set Google Form link if it is a safe https URL; otherwise a Gmail compose link with the role in the subject.
const getApplyLink = (job: CareerJob, careersEmail: string): { href: string; isForm: boolean } => {
  const url = job.applyUrl?.trim();
  if (url && url.startsWith('https://')) return { href: url, isForm: true };
  const subject = encodeURIComponent(`Application: ${job.title}`);
  return { href: getGmailComposeUrl(careersEmail, subject), isForm: false };
};

export const Careers: React.FC = () => {
  const { siteContent } = useApp();
  const careersEmail = getContactInfo(siteContent).email;

  // Extract career data from CMS if available, otherwise fallback
  const careersData: SiteCareersContent = siteContent?.careers || {
    noPositionsMessage: "We're always looking for exceptional talent, but we don't have any open positions right now. Check back soon!",
    openPositions: []
  };

  const openPositions: CareerJob[] = careersData.openPositions || [];

  return (
    <div className="pt-20 lg:pt-24 min-h-screen bg-[var(--bg-page)] text-[var(--text-body)]">
      <SEOHead
        title="Careers at DigiHust | Join our Digital Squad"
        description="Join DigiHust and work on cutting-edge Web Development, AI Automation, and Design Systems. See our open positions."
      />

      {/* Hero Section */}
      <section
        data-hero="true"
        className="relative py-20 px-6 lg:px-8 border-b border-[var(--border-subtle)] overflow-hidden bg-gradient-to-b from-[var(--bg-subtle)] to-[var(--bg-page)]"
      >
        <div className="max-w-4xl mx-auto text-center space-y-6">
          <motion.h1
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="font-display font-extrabold text-4xl sm:text-5xl lg:text-6xl text-[var(--text-heading)] leading-tight tracking-tight"
          >
            Build the future of digital <span className="text-transparent bg-clip-text bg-gradient-to-r from-[var(--brand-teal)] to-blue-500">with DigiHust.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-lg text-[var(--text-muted)] max-w-2xl mx-auto leading-relaxed"
          >
            We are a collective of engineers, designers, and strategists delivering high-impact solutions for international clients.
          </motion.p>
        </div>
      </section>

      {/* Jobs Section */}
      <section className="py-20 px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          {openPositions.length > 0 ? (
            <div className="space-y-6">
              <h2 className="text-2xl font-bold text-[var(--text-heading)]">Open Roles</h2>
              <div className="grid grid-cols-1 gap-4">
                {openPositions.map((job, index) => {
                  const apply = getApplyLink(job, careersEmail);
                  return (
                  <div key={index} className="p-6 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] hover:border-[var(--brand-teal)]/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="font-bold text-lg text-[var(--text-heading)]">{job.title}</h3>
                      <p className="text-sm text-[var(--text-muted)] mt-1">{job.department} · {job.location}</p>
                    </div>
                    <a
                      href={apply.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Apply now for ${job.title} (${apply.isForm ? 'opens application form' : 'opens email'} in a new tab)`}
                      className="px-5 py-2.5 rounded-xl bg-[var(--text-heading)] text-[var(--bg-page)] text-sm font-bold flex items-center justify-center space-x-2 hover:bg-[var(--brand-teal)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--brand-teal)]"
                    >
                      <span>Apply Now</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </a>
                  </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="text-center py-16 px-6 rounded-3xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)]"
            >
              <div className="w-16 h-16 rounded-full bg-[var(--brand-teal-subtle)] text-[var(--brand-teal)] flex items-center justify-center mx-auto mb-6">
                <Briefcase className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-bold text-[var(--text-heading)] mb-3">No open positions currently available</h3>
              <p className="text-[var(--text-muted)] max-w-lg mx-auto">
                {careersData.noPositionsMessage}
              </p>

              <div className="mt-8 pt-8 border-t border-[var(--border-subtle)]">
                <p className="text-sm text-[var(--text-muted)]">
                  Think you'd be a great fit anyway? Send your resume to <a href={getGmailComposeUrl(careersEmail)} target="_blank" rel="noopener noreferrer" className="text-[var(--brand-teal)] hover:underline font-medium">{careersEmail}</a>
                </p>
              </div>
            </motion.div>
          )}
        </div>
      </section>
    </div>
  );
};
