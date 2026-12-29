import React, { useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { getContactInfo } from '../../lib/contactInfo';

export interface SEOProps {
  title?: string;
  description?: string;
  keywords?: string;
  canonical?: string;
  ogType?: 'website' | 'article' | 'service';
  ogImage?: string;
  schema?: Record<string, unknown> | Array<Record<string, unknown>>;
}

const DEFAULT_TITLE = 'DigiHust | Digital Services Handled by Specialized Talent';
const DEFAULT_DESC = 'One company, coordinated specialist talent. DigiHust delivers web engineering, design systems, AI automation and cybersecurity under one roof.';
const DEFAULT_IMAGE = 'https://www.digihust.tech/og-image.jpg';

export const SEOHead: React.FC<SEOProps> = ({
  title = DEFAULT_TITLE,
  description = DEFAULT_DESC,
  keywords = 'digital agency, web development, graphic design, AI automation, cybersecurity, digital marketing, Pakistan Digiskill talent, bespoke software',
  canonical,
  ogType = 'website',
  ogImage = DEFAULT_IMAGE,
  schema,
}) => {
  const { siteContent } = useApp();
  const contactInfo = getContactInfo(siteContent);
  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
  const effectiveCanonical = canonical || currentUrl;

  useEffect(() => {
    // 1. Update Title
    document.title = title.includes('DigiHust') ? title : `${title} | DigiHust`;

    // 2. Helper to set or create meta tag
    const setMetaTag = (name: string, content: string, isProperty = false) => {
      const selector = isProperty ? `meta[property="${name}"]` : `meta[name="${name}"]`;
      let meta = document.querySelector(selector) as HTMLMetaElement | null;
      if (!meta) {
        meta = document.createElement('meta');
        if (isProperty) {
          meta.setAttribute('property', name);
        } else {
          meta.setAttribute('name', name);
        }
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', content);
    };

    // Standard Metas
    setMetaTag('description', description);
    setMetaTag('keywords', keywords);
    setMetaTag('author', 'DigiHust Management Team');

    // OpenGraph Metas
    setMetaTag('og:title', title, true);
    setMetaTag('og:description', description, true);
    setMetaTag('og:type', ogType, true);
    setMetaTag('og:image', ogImage, true);
    setMetaTag('og:url', effectiveCanonical, true);
    setMetaTag('og:site_name', 'DigiHust', true);

    // Twitter Card Metas
    setMetaTag('twitter:card', 'summary_large_image');
    setMetaTag('twitter:title', title);
    setMetaTag('twitter:description', description);
    setMetaTag('twitter:image', ogImage);

    // Canonical link
    let canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', effectiveCanonical);

    // Structured Data (JSON-LD)
    const existingSchema = document.getElementById('seo-jsonld');
    if (existingSchema) {
      existingSchema.remove();
    }

    const defaultOrganizationSchema = {
      '@context': 'https://schema.org',
      '@type': 'ProfessionalService',
      name: 'DigiHust',
      url: currentOrigin || 'https://www.digihust.tech',
      logo: `${currentOrigin || 'https://www.digihust.tech'}/logo.png`,
      image: ogImage,
      description: description,
      address: {
        '@type': 'PostalAddress',
        streetAddress: contactInfo.address,
        addressCountry: 'PK',
      },
      priceRange: '$$',
      openingHoursSpecification: {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
        opens: '09:00',
        closes: '20:00',
      },
      sameAs: [
        contactInfo.linkedin,
        contactInfo.github,
        contactInfo.facebook,
        contactInfo.instagram,
        contactInfo.twitter,
        contactInfo.threads,
      ],
      founder: [
        {
          '@type': 'Person',
          name: 'Mahad Abbas',
          jobTitle: 'Founder & CEO',
        },
        {
          '@type': 'Person',
          name: 'Muhammad Haseeb',
          jobTitle: 'Co-Founder',
        },
      ],
    };

    const script = document.createElement('script');
    script.id = 'seo-jsonld';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(schema || defaultOrganizationSchema);
    document.head.appendChild(script);

    return () => {
      // Clean up script on unmount
      const s = document.getElementById('seo-jsonld');
      if (s) s.remove();
    };
  }, [title, description, keywords, effectiveCanonical, ogType, ogImage, schema, currentOrigin, contactInfo.address, contactInfo.linkedin, contactInfo.github, contactInfo.facebook, contactInfo.instagram, contactInfo.twitter, contactInfo.threads]);

  return null;
};
