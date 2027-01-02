import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Linkedin, Github, Facebook, Instagram, Twitter, AtSign } from 'lucide-react';
import { SiGmail } from 'react-icons/si';
import logo96 from '../../assets/logo-96.webp';
import logo192 from '../../assets/logo-192.webp';
import { LAST_UPDATED, LAST_UPDATED_DISPLAY } from '../../config/siteConfig';
import { useApp } from '../../context/AppContext';
import { getContactInfo, getGmailComposeUrl } from '../../lib/contactInfo';
import { NewsletterSubscribeForm } from '../common/NewsletterSubscribeForm';
import './Footer.css';

interface SocialLink {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  color: string;
  glowColor: string;
  copyEmail?: string;
}

const getSocialLinks = (contactInfo: ReturnType<typeof getContactInfo>): SocialLink[] => [
  {
    label: 'LinkedIn',
    href: contactInfo.linkedin,
    icon: Linkedin,
    color: '#0A66C2',
    glowColor: 'rgba(10, 102, 194, 0.45)',
  },
  {
    label: 'GitHub',
    href: contactInfo.github,
    icon: Github,
    color: 'var(--text-heading)',
    glowColor: 'rgba(31, 122, 140, 0.4)',
  },
  {
    label: 'Facebook',
    href: contactInfo.facebook,
    icon: Facebook,
    color: '#1877F2',
    glowColor: 'rgba(24, 119, 242, 0.45)',
  },
  {
    label: 'Instagram',
    href: contactInfo.instagram,
    icon: Instagram,
    color: '#E1306C',
    glowColor: 'rgba(225, 48, 108, 0.45)',
  },
  {
    label: 'Twitter/X',
    href: contactInfo.twitter,
    icon: Twitter,
    color: '#1DA1F2',
    glowColor: 'rgba(29, 161, 242, 0.45)',
  },
  {
    label: 'Threads',
    href: contactInfo.threads,
    icon: AtSign,
    color: 'var(--text-heading)',
    glowColor: 'rgba(31, 122, 140, 0.4)',
  },
  {
    label: `Gmail (${contactInfo.email})`,
    href: getGmailComposeUrl(contactInfo.email),
    icon: SiGmail,
    color: '#EA4335',
    glowColor: 'rgba(234, 67, 53, 0.45)',
    copyEmail: contactInfo.email,
  },
];

const NewsletterForm: React.FC = () => (
  <div className="dh-footer__col">
    <h3 className="dh-footer__heading">
      Newsletter
    </h3>
    <div className="dh-footer__col-content space-y-2">
      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
        Engineering playbooks, case studies, and digital insights. Zero spam.
      </p>
      <NewsletterSubscribeForm variant="footer" />
    </div>
  </div>
);

export const Footer: React.FC = () => {
  const { siteContent } = useApp();
  const socialLinks = getSocialLinks(getContactInfo(siteContent));

  return (
    <footer className="dh-footer" aria-label="Site Footer">
      {/* Subtle top ambient border */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-px bg-gradient-to-r from-transparent via-[var(--border-subtle)] to-transparent pointer-events-none" />

      <div className="dh-footer__container">

        {/* Top Grid (Responsive 4-column layout with compact breathing room) */}
        <div className="dh-footer__grid">

          {/* Brand Column */}
          <div className="dh-footer__col-brand">
            <div className="dh-footer__brand-header">
              <Link to="/" className="inline-flex items-center space-x-2.5 group">
                <img 
                  src={logo96}
                  srcSet={`${logo96} 1x, ${logo192} 2x`}
                  alt="DigiHust Logo" 
                  width={32}
                  height={32}
                  decoding="async"
                  className="h-8 w-auto max-w-[36px] object-contain group-hover:scale-105 transition-transform duration-200 ease-out" 
                />
                <span className="font-display font-extrabold text-xl text-[var(--text-heading)] group-hover:text-[var(--brand-teal)] transition-colors duration-200">
                  DigiHust
                </span>
              </Link>
              <span className="text-[10px] font-extrabold text-[var(--brand-teal-text)] uppercase tracking-widest border-l border-[var(--border-subtle)] pl-3">
                Hustle. Create. Deliver.
              </span>
            </div>
            <div className="dh-footer__col-content space-y-3">
              <p className="text-xs text-[var(--text-muted)] max-w-md leading-relaxed">
                One company. Specialized digital talent. Providing end-to-end web engineering, brand identity, AI workflows, and cybersecurity.
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Founded by <Link to="/about#team" className="text-[var(--text-heading)] hover:text-[var(--brand-teal)] font-bold transition-colors underline underline-offset-2">Mahad Abbas</Link> & <Link to="/about#team" className="text-[var(--text-heading)] hover:text-[var(--brand-teal)] font-bold transition-colors underline underline-offset-2">Muhammad Haseeb</Link>.
              </p>
              
              {/* Social Vector Icons */}
              <div className="flex flex-wrap gap-2.5 pt-2">
                {socialLinks.map((s) => {
                  const IconComponent = s.icon;
                  return (
                    <div key={s.label} className="relative group">
                      <a
                        href={s.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={s.label}
                        aria-label={s.label}
                        onClick={() => {
                          if (s.copyEmail && navigator.clipboard) {
                            navigator.clipboard.writeText(s.copyEmail).catch(() => {});
                          }
                        }}
                        className="relative w-8 h-8 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--brand-teal)] hover:bg-[var(--brand-teal-subtle)] flex items-center justify-center transition-all duration-200 cursor-pointer group-hover:-translate-y-0.5 active:translate-y-0 z-10"
                      >
                        <IconComponent 
                          className="w-3.5 h-3.5 transition-transform duration-200" 
                          style={{ color: s.color }}
                        />
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Capabilities */}
          <div className="dh-footer__col-links">
            <h3 className="dh-footer__heading">Capabilities</h3>
            <div className="dh-footer__col-content">
              <ul className="grid grid-cols-2 md:grid-cols-1 gap-x-4 gap-y-2 text-xs text-[var(--text-muted)]">
                {[
                  { name: 'Web Development', href: '/services/saas-mvp-development' },
                  { name: 'Creative & UI/UX', href: '/services/brand-identity-design-system' },
                  { name: 'AI & Automation', href: '/services/ai-workflow-automation' },
                  { name: 'Digital Marketing', href: '/services/digital-marketing-seo' },
                  { name: 'Cybersecurity', href: '/services/cybersecurity-audit' },
                  { name: 'Data Intelligence', href: '/services/data-intelligence-analytics' },
                ].map((s) => (
                  <li key={s.name}>
                    <Link 
                      to={s.href} 
                      className="hover:text-[var(--text-heading)] hover:translate-x-0.5 transition-all duration-180 ease-out inline-flex items-center space-x-1 group"
                    >
                      <span>{s.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Navigation */}
          <div className="dh-footer__col-links">
            <h3 className="dh-footer__heading">Company</h3>
            <div className="dh-footer__col-content">
              <ul className="grid grid-cols-2 md:grid-cols-1 gap-x-4 gap-y-2 text-xs text-[var(--text-muted)]">
                {[
                  { label: 'Selected Work', href: '/portfolio' },
                  { label: 'How We Work', href: '/how-it-works' },
                  { label: 'Our Story', href: '/about' },
                  { label: 'Meet the Team', href: '/about#team' },
                  { label: 'Knowledge Hub', href: '/blog' },
                  { label: 'Careers', href: '/careers' },
                  { label: 'Get a Quote', href: '/contact' },
                  { label: 'Editorial Policy', href: '/editorial-policy' },
                ].map((link) => (
                  <li key={link.label}>
                    <Link 
                      to={link.href} 
                      className="hover:text-[var(--text-heading)] hover:translate-x-0.5 transition-all duration-180 ease-out inline-block"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Newsletter Column */}
          <div className="dh-footer__col-newsletter">
            <NewsletterForm />
          </div>

        </div>

        {/* Bottom Row */}
        <div className="dh-footer__bottom">
          <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-3 text-center sm:text-left">
            <div className="flex items-center space-x-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--brand-teal)]" />
              <span>© {new Date().getFullYear()} DigiHust. All rights reserved. Sourced on Digiskill talent.</span>
            </div>
            <span className="hidden sm:inline">·</span>
            <span>Last updated: <time dateTime={LAST_UPDATED}>{LAST_UPDATED_DISPLAY}</time></span>
          </div>
          <div className="flex items-center space-x-3">
            <Link to="/editorial-policy" className="hover:text-[var(--text-heading)] hover:underline transition-colors duration-180">Editorial Policy</Link>
            <span>·</span>
            <Link to="/privacy" className="hover:text-[var(--text-heading)] hover:underline transition-colors duration-180">Privacy Policy</Link>
            <span>·</span>
            <Link to="/terms" className="hover:text-[var(--text-heading)] hover:underline transition-colors duration-180">Terms of Service</Link>
          </div>
        </div>

      </div>
    </footer>
  );
};
