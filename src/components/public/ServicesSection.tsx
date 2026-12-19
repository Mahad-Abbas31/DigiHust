import React, { useRef, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useApp } from '../../context/AppContext';
import {
  HOME_SERVICE_IMAGES,
  getResolvedHomeServices,
  hasHomeServiceOwnTranslation,
} from '../../lib/homeServicesContent';
import { LiquidRing } from './LiquidRing';
import './ServicesSection.css';

export interface ServiceImagePair {
  light: string;
  dark: string;
}

export const SERVICE_IMAGES = HOME_SERVICE_IMAGES;

interface PreloadedServiceImgProps {
  src: string;
  alt: string;
  className: string;
}

const PreloadedServiceImg: React.FC<PreloadedServiceImgProps> = ({ src, alt, className }) => {
  const [displayedSrc, setDisplayedSrc] = useState(src);

  useEffect(() => {
    if (src === displayedSrc) return;
    let cancelled = false;
    const loader = new Image();
    loader.src = src;
    const apply = () => {
      if (!cancelled) setDisplayedSrc(src);
    };
    if (typeof loader.decode === 'function') {
      loader.decode().then(apply, () => {
        if (!cancelled && loader.complete && loader.naturalWidth > 0) {
          apply();
        }
      });
    } else {
      loader.onload = apply;
    }
    return () => {
      cancelled = true;
    };
  }, [src, displayedSrc]);

  return (
    <img
      src={displayedSrc}
      alt={alt}
      width={996}
      height={884}
      loading="lazy"
      decoding="async"
      className={className}
    />
  );
};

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
  const { language, t } = useLanguage();
  const { siteContent } = useApp();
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

  const resolvedServices = getResolvedHomeServices(
    siteContent,
    language,
    (key) => hasHomeServiceOwnTranslation(language, key)
  );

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
            {resolvedServices.map((svc, idx) => (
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
                  aria-label={`${svc.altTitle} - ${t('services_explore') || 'Explore Service'}`}
                >
                  {/* Visually-hidden full title for SEO and screen readers */}
                  <span className="sr-only">{svc.altTitle}</span>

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
                    {svc.title}
                  </h3>

                  {/* DESCRIPTION BLOCK (reserved 3 lines height) */}
                  <p className="dh-services-card__desc">
                    {svc.description}
                  </p>

                  {/* IMAGE AT BOTTOM */}
                  <div className="dh-services-card__media">
                    <PreloadedServiceImg
                      src={svc.imageLight}
                      alt={svc.altTitle}
                      className="dh-services-card__img dh-services-card__img--light"
                    />
                    <PreloadedServiceImg
                      src={svc.imageDark}
                      alt={svc.altTitle}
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
