import React, { useMemo, useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { SEOHead } from '../seo/SEOHead';
import { NotFoundPage } from '../utility/NotFoundPage';
import { PageHeading } from '../ui/PageHeading';
import { ClosingCtaSection } from '../common/ClosingCtaSection';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  HOME_SERVICE_IMAGES,
  findResolvedServiceBySlug,
  hasSavedHomeServicesList,
} from '../../lib/homeServicesContent';
import { RichTextBody } from '../../lib/richTextRenderer';
import './ServiceDetailPage.css';

export const ServiceDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { siteContent, cmsReady } = useApp();
  const { language, t } = useLanguage();

  const [lightImgFailed, setLightImgFailed] = useState(false);
  const [darkImgFailed, setDarkImgFailed] = useState(false);

  const hasSavedList = hasSavedHomeServicesList(siteContent?.homeServices);
  const service = useMemo(
    () => findResolvedServiceBySlug(siteContent, language, slug),
    [siteContent, language, slug]
  );

  useEffect(() => {
    setLightImgFailed(false);
    setDarkImgFailed(false);
  }, [service?.id, service?.imageLight, service?.imageDark]);

  if (!service && !cmsReady && !hasSavedList) {
    return <div className="pt-20 min-h-screen bg-[var(--bg-page)]" aria-busy="true" />;
  }

  if (!service) {
    return <NotFoundPage />;
  }

  const lightSrc = lightImgFailed ? HOME_SERVICE_IMAGES['s-web'].light : service.imageLight;
  const darkSrc = darkImgFailed ? HOME_SERVICE_IMAGES['s-web'].dark : service.imageDark;
  const detailText = (service.pageDescription || '').trim() || service.description;

  return (
    <div className="dh-svc-detail-page min-h-screen">
      <SEOHead
        title={`${service.altTitle} | DigiHust`}
        description={
          service.description ||
          `${service.altTitle} delivered by coordinated engineering and digital specialists at DigiHust.`
        }
        schema={{
          '@context': 'https://schema.org',
          '@type': 'Service',
          serviceType: service.altTitle,
          provider: {
            '@type': 'Organization',
            name: 'DigiHust',
            url: 'https://www.digihust.tech',
          },
          description: service.description || service.altTitle,
        }}
      />

      <section className="dh-svc-detail-hero">
        <div>
          <Link to="/services" className="dh-svc-detail-back">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{t('nav_services') || 'Services'}</span>
          </Link>

          <PageHeading
            as="h1"
            align="start"
            title={service.altTitle}
            subtitle={service.description}
            className="dh-svc-detail-heading"
          />

          <div className="dh-svc-detail-cta">
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[var(--dh-primary)] hover:bg-[var(--dh-primary-hover)] text-[var(--dh-primary-contrast)] font-bold text-sm shadow-lg transition-[transform,background-color]"
            >
              <span>{t('cta_start_project') || 'Start a Project'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="dh-glass dh-svc-detail-media">
          <div className="dh-svc-detail-media__frame">
            <img
              src={lightSrc}
              alt={service.altTitle}
              width={540}
              height={480}
              onError={() => setLightImgFailed(true)}
              className="dh-svc-detail-img dh-svc-detail-img--light"
            />
            <img
              src={darkSrc}
              alt={service.altTitle}
              width={540}
              height={480}
              onError={() => setDarkImgFailed(true)}
              className="dh-svc-detail-img dh-svc-detail-img--dark"
            />
          </div>
        </div>
      </section>

      {detailText && (
        <section className="dh-svc-detail-body">
          <RichTextBody text={detailText} className="dh-svc-detail-prose" />
        </section>
      )}

      <ClosingCtaSection />
    </div>
  );
};

export default ServiceDetailPage;
