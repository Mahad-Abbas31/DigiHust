import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useApp } from '../../context/AppContext';
import {
  getResolvedHomeServices,
  hasHomeServiceOwnTranslation,
} from '../../lib/homeServicesContent';
import './ServicesSection.css';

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

// Motion variants
const cardMotionVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: (customIndex: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
      ease: [0.22, 1, 0.36, 1] as const,
      delay: (customIndex % 4) * 0.07,
    },
  }),
};

export const HomeServiceCardGrid: React.FC = () => {
  const { language, t } = useLanguage();
  const { siteContent } = useApp();
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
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

  return (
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
  );
};
