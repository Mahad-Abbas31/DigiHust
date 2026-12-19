import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { HOME_SERVICE_IMAGES } from '../../lib/homeServicesContent';
import { HomeServiceCardGrid } from './HomeServiceCardGrid';
import { LiquidRing } from './LiquidRing';
import './ServicesSection.css';

export interface ServiceImagePair {
  light: string;
  dark: string;
}

export const SERVICE_IMAGES = HOME_SERVICE_IMAGES;

export const ServicesSection: React.FC = () => {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);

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
          <HomeServiceCardGrid />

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
