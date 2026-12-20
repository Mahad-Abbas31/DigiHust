import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, CheckCircle2, ShieldCheck, Target, Zap, Rocket } from 'lucide-react';
import { SEOHead } from '../seo/SEOHead';
import { TeamSection } from './TeamSection';
import { useApp } from '../../context/AppContext';
import './About.css';

export const About: React.FC = () => {
  const { siteContent } = useApp();
  const aboutData = siteContent?.about;
  const prefersReduced = useReducedMotion();

  return (
    <div className="dh-about-page pt-16">
      <SEOHead
        title="About DigiHust | Our Origin, Mission & Team Model"
        description="Learn how DigiHust was founded inside the Digiskill ecosystem to bridge Pakistani digital talent with international client opportunities under one managed entity."
        schema={{
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: 'About DigiHust',
          description: 'Learn how DigiHust was founded inside the Digiskill ecosystem to bridge Pakistani digital talent with international client opportunities under one managed entity.',
          url: 'https://www.digihust.tech/about',
          publisher: {
            '@type': 'Organization',
            name: 'DigiHust',
            url: 'https://www.digihust.tech'
          }
        }}
      />

      {/* Header */}
      <section data-hero="true" className="dh-about-page__section dh-about-page__section--band-page dh-about-mission px-6 lg:px-8">
        <div className="max-w-7xl mx-auto dh-about-mission__inner">
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReduced ? 0 : 0.4 }}
            className="text-center"
          >
            <h1 className="font-display font-extrabold text-4xl sm:text-5xl lg:text-6xl text-[var(--text-heading)] mb-6 dh-about-page__heading">
              The DigiHust Mission.
            </h1>
            <p className="text-lg text-[var(--text-body)] dh-about-page__copy">
              {aboutData?.mission || "Founded inside Pakistan's Digiskill community to replace isolated freelance hustling with managed, world-class project delivery."}
            </p>
            <div className="dh-about-mission__accent" aria-hidden="true" />
          </motion.div>
        </div>
      </section>

      {/* The Problem Section */}
      <section className="dh-about-page__section dh-about-page__section--band-page px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: prefersReduced ? 0 : 0.5 }}
            className="text-center"
          >
            <h2 className="font-display font-extrabold text-[var(--text-heading)] dh-about-page__heading dh-about-page__heading--section">
              Exceptional Talent. Broken Freelance Marketplaces.
            </h2>
            <div className="dh-about-page__copy dh-about-page__copy--stack">
              <p className="dh-about-page__lead">
                Pakistan produces thousands of skilled software engineers, brand designers, and AI practitioners every year. Yet, on traditional gig marketplaces, individual freelancers are trapped in races to the bottom on price, working in isolated silos without project management support.
              </p>
              <p className="dh-about-page__subcopy">
                Simultaneously, international companies waste dozens of hours vetting unverified profiles, struggling through communication barriers, and trying to orchestrate multiple uncoordinated freelancers.
              </p>
            </div>
          </motion.div>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: prefersReduced ? 0 : 0.5 }}
            className="dh-about-stats-strip"
          >
            {[
              {
                stat: '10,000+',
                title: 'Digiskill Graduates Sourced',
                sub: 'Vetted domain specialists ready for enterprise delivery',
              },
              {
                stat: '78%',
                title: 'Client Time Saved',
                sub: 'By interacting with one lead rather than five disparate freelancers',
              },
              {
                stat: '100%',
                title: 'Accountability Guaranteed',
                sub: 'Under single SLA contract with dedicated quality checkpoints',
              },
            ].map((s) => (
              <div key={s.title} className="dh-about-stats-strip__item">
                <div className="font-display dh-about-stats-strip__num">{s.stat}</div>
                <h3 className="dh-about-stats-strip__title">{s.title}</h3>
                <p className="dh-about-stats-strip__sub">{s.sub}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* The Solution Section */}
      <section className="dh-about-page__section dh-about-page__section--band-tinted px-6 lg:px-8 border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: prefersReduced ? 0 : 0.5 }}
            className="text-center"
          >
            <h2 className="font-display font-extrabold text-[var(--text-heading)] dh-about-page__heading dh-about-page__heading--section">
              A Sustainable Bridge Between Talent & Enterprise Demand.
            </h2>
            <div className="dh-about-page__copy dh-about-page__copy--stack">
              <p className="dh-about-page__lead">
                DigiHust operates as a centralized management and delivery engine. We acquire clients centrally, architect technical solutions, and route development directly to specialized squads.
              </p>
              <p className="dh-about-page__subcopy">
                Clients receive agency-grade reliability, transparent communication, and structured delivery. Our specialists receive continuous growth, mentorship, and a collaborative team environment.
              </p>
            </div>
          </motion.div>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: prefersReduced ? 0 : 0.5 }}
            className="dh-about-features-grid"
          >
            {[
              {
                icon: <Target className="w-6 h-6 text-[var(--text-heading)]" />,
                title: 'Centralized Client Scoping',
                desc: 'Single point of contact, professional scoping, and dedicated sprint management.',
              },
              {
                icon: <Zap className="w-6 h-6 text-amber-400" />,
                title: 'Specialized Squads, Not Generalists',
                desc: 'Every project receives domain specialists matched to their exact tech requirements.',
              },
              {
                icon: <ShieldCheck className="w-6 h-6 text-emerald-400" />,
                title: 'Verified Quality Standards',
                desc: 'Structured code reviews, strict staging QA passes, and verifiable credentials.',
              },
            ].map((item) => (
              <div key={item.title} className="dh-about-feature-card">
                <div className="dh-about-feature-card__icon">{item.icon}</div>
                <h3 className="font-bold text-[var(--text-heading)] text-base mb-2">{item.title}</h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </section>


      {/* Core Values (Hustle. Create. Deliver.) */}
      <section className="bg-[var(--bg-page)] py-20 px-6 lg:px-8">
        <div className="max-w-5xl mx-auto text-center">
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-[var(--text-heading)] mb-12">
            How We Operate Every Day
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
            {[
              {
                word: 'Hustle',
                tag: 'Proactive Drive',
                desc: 'We do not wait for solutions to appear. We actively diagnose, prototype, and build with relentless urgency.',
              },
              {
                word: 'Create',
                tag: 'Craft & Precision',
                desc: 'We build with clean architectural discipline, intentional UI design, and production-grade maintainability.',
              },
              {
                word: 'Deliver',
                tag: 'Accountability',
                desc: 'Promises made are promises delivered. Every milestone is rigorously tested before client sign-off.',
              },
            ].map((val) => (
              <motion.div
                key={val.word}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                whileHover={{ y: -6, scale: 1.01 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:shadow-xl hover:border-[var(--brand-teal)] transition-all duration-200 ease-out cursor-default select-none"
              >
                <span className="text-xs font-bold text-[var(--brand-teal)] uppercase tracking-wider">
                  {val.tag}
                </span>
                <h3 className="font-display font-black text-3xl text-[var(--text-heading)] my-2">
                  {val.word}.
                </h3>
                <p className="text-sm text-[var(--text-body)] leading-relaxed">{val.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Team (founders, specialists, interns) — merged from the former /team page */}
      <section id="team" aria-label="Our team" className="team-section-root scroll-mt-20">
        <TeamSection />
      </section>

      {/* CTA */}
      <section className="bg-[var(--bg-page)] py-20 px-6 lg:px-8 text-center border-t border-[var(--border-subtle)]">
        <h2 className="font-display font-extrabold text-3xl text-[var(--text-heading)] mb-4">
          Partner with DigiHust
        </h2>
        <p className="text-[var(--text-body)] mb-8 max-w-md mx-auto">
          Whether you need a dedicated development squad or a complete brand overhaul, we are ready.
        </p>
        <Link
          to="/contact"
          className="inline-flex items-center space-x-2 px-8 py-4 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white font-bold shadow-lg transition-all"
        >
          <span>Get a Scoped Quote</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </section>
    </div>
  );
};
