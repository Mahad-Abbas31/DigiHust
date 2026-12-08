import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { LiquidRing } from './LiquidRing';
import './ServicesSection.css';

export interface ServiceImagePair {
  light: string;
  dark: string;
}

export interface ServiceItem {
  id: string;
  number: string;
  titleKey: string;
  shortTitleKey: string;
  descKey: string;
  route: string;
  image: ServiceImagePair;
}

export const SERVICE_IMAGES: Record<string, ServiceImagePair> = {
  's-web': {
    light: '/images/services/light/web-mobile.webp',
    dark: '/images/services/dark/web-mobile.webp',
  },
  's-creative': {
    light: '/images/services/light/ui-ux-branding.webp',
    dark: '/images/services/dark/ui-ux-branding.webp',
  },
  's-ai': {
    light: '/images/services/light/ai-automation.webp',
    dark: '/images/services/dark/ai-automation.webp',
  },
  's-marketing': {
    light: '/images/services/light/marketing-seo.webp',
    dark: '/images/services/dark/marketing-seo.webp',
  },
  's-cybersecurity': {
    light: '/images/services/light/cybersecurity.webp',
    dark: '/images/services/dark/cybersecurity.webp',
  },
  's-data-intelligence': {
    light: '/images/services/light/data-analytics.webp',
    dark: '/images/services/dark/data-analytics.webp',
  },
  's-strategy': {
    light: '/images/services/light/business-strategy.webp',
    dark: '/images/services/dark/business-strategy.webp',
  },
  's-cloud-devops': {
    light: '/images/services/light/cloud-devops.webp',
    dark: '/images/services/dark/cloud-devops.webp',
  },
};

// 8 Services: 6 existing from Step 0b + 2 candidate new services
export const SERVICES: ServiceItem[] = [
  {
    id: 's-web',
    number: '01',
    titleKey: 'service_feat_web_title',
    shortTitleKey: 'service_feat_web_short',
    route: '/services/saas-mvp-development',
    image: SERVICE_IMAGES['s-web'],
    descKey: 'service_feat_web_desc',
  },
  {
    id: 's-creative',
    number: '02',
    titleKey: 'service_feat_creative_title',
    shortTitleKey: 'service_feat_creative_short',
    route: '/services/brand-identity-design-system',
    image: SERVICE_IMAGES['s-creative'],
    descKey: 'service_feat_creative_desc',
  },
  {
    id: 's-ai',
    number: '03',
    titleKey: 'service_feat_ai_title',
    shortTitleKey: 'service_feat_ai_short',
    route: '/services/ai-workflow-automation',
    image: SERVICE_IMAGES['s-ai'],
    descKey: 'service_feat_ai_desc',
  },
  {
    id: 's-marketing',
    number: '04',
    titleKey: 'service_feat_marketing_title',
    shortTitleKey: 'service_feat_marketing_short',
    route: '/services/digital-marketing-seo',
    image: SERVICE_IMAGES['s-marketing'],
    descKey: 'service_feat_marketing_desc',
  },
  {
    id: 's-cybersecurity',
    number: '05',
    titleKey: 'service_feat_cyber_title',
    shortTitleKey: 'service_feat_cyber_short',
    route: '/services/cybersecurity-audit',
    image: SERVICE_IMAGES['s-cybersecurity'],
    descKey: 'service_feat_cyber_desc',
  },
  {
    id: 's-data-intelligence',
    number: '06',
    titleKey: 'service_feat_data_title',
    shortTitleKey: 'service_feat_data_short',
    route: '/services/data-intelligence-analytics',
    image: SERVICE_IMAGES['s-data-intelligence'],
    descKey: 'service_feat_data_desc',
  },
  {
    id: 's-strategy',
    number: '07',
    titleKey: 'service_feat_strategy_title',
    shortTitleKey: 'service_feat_strategy_short',
    route: '/services#s-strategy',
    image: SERVICE_IMAGES['s-strategy'],
    descKey: 'service_feat_strategy_desc',
  },
  {
    id: 's-cloud-devops',
    number: '08',
    titleKey: 'service_feat_cloud_title',
    shortTitleKey: 'service_feat_cloud_short',
    route: '/services#s-cloud-devops',
    image: SERVICE_IMAGES['s-cloud-devops'],
    descKey: 'service_feat_cloud_desc',
  },
];

// Motion variants (Item 5)
const cardMotionVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: (customIndex: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
      ease: [0.22, 1, 0.36, 1],
      delay: (customIndex % 4) * 0.07,
    },
  }),
};

export const ServicesSection: React.FC = () => {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const isInView = useInView(sectionRef, { once: true, margin: '-60px' });
  const [prefersReducedMotion, setPrefersReducedMotion] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mql.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  // Heading split: "One Company." in Outfit 300, "Every Digital Need." in Fraunces italic 400
  const headingText = t('services_heading') || 'One Company. Every Digital Need.';
  const dotIndex = headingText.indexOf('.');
  const firstPart = dotIndex !== -1 ? headingText.slice(0, dotIndex + 1) : headingText;
  const secondPart = dotIndex !== -1 ? headingText.slice(dotIndex + 1).trim() : '';

  return (
    <section
      id="capabilities"
      ref={sectionRef}
      className="dh-services"
      aria-labelledby="dh-services-heading"
    >
      <div className="dh-services__container">
        {/* Big Rounded Frame */}
        <div className="dh-services__frame">
          {/* Decorative Ring Background Layer (Item 1 & 2) */}
          <div className="dh-services__bg" aria-hidden="true">
            <LiquidRing className="dh-services__ring" />
          </div>

          {/* Centered Heading */}
          <div className="dh-services__header">
            {/* Heading on ONE line on desktop, centered; visually-hidden subtext */}
            <h2 id="dh-services-heading" className="dh-services__title">
              <span className="dh-services__title-primary">{firstPart}</span>{' '}
              {secondPart && (
                <span className="dh-services__title-accent">{secondPart}</span>
              )}
            </h2>
            {t('services_sub') && (
              <p className="dh-services__subtext sr-only">{t('services_sub')}</p>
            )}
          </div>

          {/* 4 Cards per row, 2 rows (desktop >= 1024px) */}
          <div className="dh-services__grid">
            {SERVICES.map((svc, idx) => (
              <motion.div
                key={svc.id}
                custom={idx}
                variants={prefersReducedMotion ? undefined : cardMotionVariants}
                initial={prefersReducedMotion ? false : 'hidden'}
                whileInView="visible"
                viewport={{ once: true, margin: '-40px' }}
                className="dh-services-card-wrap"
              >
                <Link
                  to={svc.route}
                  className="dh-services-card"
                  data-service={svc.id}
                  aria-label={`${t(svc.titleKey)} - ${t('services_explore') || 'Explore Service'}`}
                >
                  {/* Visually-hidden full title for SEO and screen readers */}
                  <span className="sr-only">{t(svc.titleKey)}</span>

                  {/* TOP ROW */}
                  <div className="dh-services-card__top">
                    <span className="dh-services-card__number" aria-hidden="true">
                      {svc.number}
                    </span>
                    <span className="dh-services-card__pill">
                      <span className="dh-services-card__pill-label">
                        {t('services_more_info') || 'More info'}
                      </span>
                      <span className="dh-services-card__pill-arrow-wrap">
                        <ArrowRight className="dh-services-card__pill-arrow" size={14} />
                      </span>
                    </span>
                  </div>

                  {/* FLEXIBLE SPACER */}
                  <div className="dh-services-card__spacer" />

                  {/* TITLE (Single line, short title) */}
                  <h3 className="dh-services-card__title">
                    {t(svc.shortTitleKey) || t(svc.titleKey)}
                  </h3>

                  {/* DESCRIPTION BLOCK (reserved 3 lines height) */}
                  <p className="dh-services-card__desc">
                    {t(svc.descKey)}
                  </p>

                  {/* IMAGE AT BOTTOM */}
                  <div className="dh-services-card__media">
                    <img
                      src={svc.image.light}
                      alt={t(svc.titleKey)}
                      width={996}
                      height={884}
                      loading="lazy"
                      decoding="async"
                      className="dh-services-card__img dh-services-card__img--light"
                    />
                    <img
                      src={svc.image.dark}
                      alt={t(svc.titleKey)}
                      width={996}
                      height={884}
                      loading="lazy"
                      decoding="async"
                      className="dh-services-card__img dh-services-card__img--dark"
                    />
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>

          {/* Centered View All Pill */}
          <div className="dh-services__footer">
            <Link to="/services" className="dh-services__view-all-pill">
              <span className="dh-services__view-all-label">
                {t('services_view_all') || 'View all services in detail'}
              </span>
              <span className="dh-services__view-all-arrow-wrap">
                <ArrowRight className="dh-services__view-all-arrow" size={14} />
              </span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ServicesSection;
