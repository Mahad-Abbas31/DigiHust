import type { SiteContent, SiteCaseStudy } from '../types';
import { formatImageUrl } from '../lib/imageUrlHelper';

export interface GalleryItem {
  src: string;
  alt: string;
  caption?: string;
}

export interface CaseStudyStat {
  value: string;
  label: string;
}

export interface CaseStudyTool {
  name: string;
  iconUrl?: string;
}

export const PROCESS_ICON_OPTIONS = [
  { key: 'search', label: 'Search / Research' },
  { key: 'user', label: 'User / Define' },
  { key: 'lightbulb', label: 'Lightbulb / Ideate' },
  { key: 'pen', label: 'Pen / Design' },
  { key: 'code', label: 'Code / Build' },
  { key: 'check', label: 'Check / Test' },
  { key: 'rocket', label: 'Rocket / Launch' },
  { key: 'layers', label: 'Layers / System' },
] as const;

export type ProcessIconKey = typeof PROCESS_ICON_OPTIONS[number]['key'];

export interface CaseStudyProcessStep {
  title: string;
  items: string[];
  icon?: ProcessIconKey;
}

export interface CaseStudyData {
  summary: string;
  challenge?: string;
  solution?: string;
  results?: string;
  gallery?: GalleryItem[];
  // Optional fields for the reference layout (all optional; empty = section hidden)
  eyebrow?: string;
  credit?: string;
  date?: string;
  subtitle?: string;
  logo?: { src: string; alt: string };
  roles?: string[];
  stats?: CaseStudyStat[];
  tools?: CaseStudyTool[];
  process?: CaseStudyProcessStep[];
}

export interface Project {
  id: string;
  slug: string;
  category: string;
  title: string;
  shortDescription: string;
  cardImage: {
    src: string;
    alt: string;
  };
  previewUrl?: string;
  published: boolean;
  order: number;
  caseStudy?: CaseStudyData;

  // Compatibility fields for existing views & modal inspectors
  client: string;
  clientRating?: number;
  description: string;
  filterCat: string;
  challenge: string;
  solution: string;
  results: string[];
  tags: string[];
  img: string;
  projectUrl?: string;
}

export type WorkProject = Project;

export const toSlug = (text: string): string => {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

export const sanitizeSlugInput = (text: string): string => {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+/, '');
};

export const hasSavedWorkProjects = (siteContent?: Partial<SiteContent> | null): boolean =>
  Array.isArray(siteContent?.workProjects);

export const getProjectLiveUrl = (project: { previewUrl?: string; projectUrl?: string; title?: string }): string => {
  if (project.previewUrl && project.previewUrl.trim() !== '') {
    return project.previewUrl;
  }
  if (project.projectUrl && project.projectUrl.trim() !== '') {
    return project.projectUrl;
  }
  const t = (project.title || '').toLowerCase();
  if (t.includes('mashaallah')) return 'https://mashaallahbangles.com';
  if (t.includes('nawaz')) return 'https://alnawazindustries.com';
  if (t.includes('spoon')) return 'https://therusticspoon.com';
  if (t.includes('real-estate') || t.includes('estate')) return 'https://estatesdirect.demo';
  if (t.includes('automotive') || t.includes('veloce')) return 'https://veloce-motors.demo';
  if (t.includes('hospital') || t.includes('titan') || t.includes('bi')) return 'https://titan-bi.demo';
  if (t.includes('fintech') || t.includes('apex')) return 'https://apex-trading.demo';
  if (t.includes('logistics') || t.includes('logixpress')) return 'https://logixpress-ai.demo';
  if (t.includes('ecommerce') || t.includes('nexus')) return 'https://nexus-goods.demo';
  return '';
};

const cleanStr = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const cleanList = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(cleanStr).filter((s) => s.length > 0) : [];
const isProcessIcon = (v: unknown): v is ProcessIconKey =>
  PROCESS_ICON_OPTIONS.some((o) => o.key === v);

/**
 * Sanitizes the optional layout fields of a case study so partially filled
 * CMS data never renders blank items. Unknown keys are kept as-is.
 */
export const normalizeCaseStudy = (cs: CaseStudyData): CaseStudyData => {
  const logoSrc = cleanStr(cs.logo?.src);
  return {
    ...cs,
    eyebrow: cleanStr(cs.eyebrow) || undefined,
    credit: cleanStr(cs.credit) || undefined,
    date: cleanStr(cs.date) || undefined,
    subtitle: cleanStr(cs.subtitle) || undefined,
    logo: logoSrc ? { src: logoSrc, alt: cleanStr(cs.logo?.alt) } : undefined,
    roles: cleanList(cs.roles),
    stats: Array.isArray(cs.stats)
      ? cs.stats
          .map((s) => ({ value: cleanStr(s?.value), label: cleanStr(s?.label) }))
          .filter((s) => s.value || s.label)
      : [],
    tools: Array.isArray(cs.tools)
      ? cs.tools
          .map((t) => ({ name: cleanStr(t?.name), iconUrl: cleanStr(t?.iconUrl) || undefined }))
          .filter((t) => t.name)
      : [],
    process: Array.isArray(cs.process)
      ? cs.process
          .map((p) => ({
            title: cleanStr(p?.title),
            items: cleanList(p?.items),
            icon: isProcessIcon(p?.icon) ? p.icon : undefined,
          }))
          .filter((p) => p.title)
      : [],
  };
};

export const normalizeProject = (raw: any, index: number = 0): Project => {
  const title = raw.title || 'Untitled Project';
  const slug = raw.slug || toSlug(title) || `project-${raw.id || index}`;
  const category = raw.category || 'Web Development';
  const shortDescription = raw.shortDescription || raw.description || raw.summary || '';
  const imgUrl = raw.cardImage?.src || raw.img || raw.heroImage || '';
  const altText = raw.cardImage?.alt || raw.title || 'Project preview';
  const previewUrl = raw.previewUrl || raw.projectUrl || '';
  const published = raw.published !== false;
  const order = typeof raw.order === 'number' ? raw.order : index;

  let caseStudy: CaseStudyData | undefined =
    raw.caseStudy && typeof raw.caseStudy === 'object' ? normalizeCaseStudy(raw.caseStudy) : undefined;
  if (!caseStudy && (raw.summary || raw.challenge || raw.solution || raw.results)) {
    caseStudy = {
      summary: raw.summary || shortDescription,
      challenge: raw.challenge,
      solution: raw.solution,
      results: Array.isArray(raw.results) ? raw.results.join('\n') : (raw.results || ''),
      gallery: raw.gallery || [],
    };
  }

  const resultsArr = Array.isArray(raw.results)
    ? raw.results
    : raw.results
      ? [String(raw.results)]
      : caseStudy?.results
        ? [caseStudy.results]
        : [];

  const rawRating = typeof raw.clientRating === 'number'
    ? raw.clientRating
    : (raw.clientRating ? parseFloat(String(raw.clientRating)) : undefined);
  const clientRating = typeof rawRating === 'number' && !isNaN(rawRating) && rawRating >= 0.5 && rawRating <= 5
    ? Math.round(rawRating * 2) / 2
    : undefined;

  return {
    id: String(raw.id || slug),
    slug,
    category,
    filterCat: raw.filterCat || (category.includes('Design') || category.includes('Brand') ? 'Creative' : category.includes('AI') ? 'AI & Data' : 'Development'),
    title,
    client: (raw.client || '').trim(),
    clientRating,
    shortDescription,
    description: raw.description || shortDescription,
    cardImage: {
      src: imgUrl,
      alt: altText,
    },
    img: imgUrl,
    previewUrl,
    projectUrl: previewUrl,
    published,
    order,
    caseStudy,
    challenge: raw.challenge || caseStudy?.challenge || '',
    solution: raw.solution || caseStudy?.solution || '',
    results: resultsArr,
    tags: Array.isArray(raw.tags) ? raw.tags : [],
  };
};

export const PROJECTS: Project[] = [
  {
    id: 'real-estate-portal',
    slug: 'real-estate-marketplace-portal',
    category: 'Web Development',
    filterCat: 'Development',
    title: 'Real-Estate Marketplace Portal',
    client: 'Estates Direct UK',
    shortDescription: 'High-performance property listing and agent management platform with interactive geospatial search and instant inquiry routing.',
    description: 'High-performance property listing and agent management platform with interactive geospatial search and instant inquiry routing.',
    cardImage: {
      src: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80',
      alt: 'Real Estate Marketplace Portal Dashboard',
    },
    img: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80',
    previewUrl: 'https://estatesdirect.demo',
    projectUrl: 'https://estatesdirect.demo',
    published: true,
    order: 0,
    tags: ['React', 'Node.js', 'PostgreSQL', 'Tailwind CSS', 'PostGIS', 'AWS'],
    challenge: 'Legacy WordPress backend suffering from 5+ second load times and unscalable database indexing across 40,000+ UK property listings. Heavy traffic during listing drop hours caused checkout drop-offs and listing sync failures.',
    solution: 'Re-engineered from scratch with Next.js, Node.js, and PostgreSQL with PostGIS for sub-second spatial queries. Added real-time WebSocket agent lead dispatching and automated cache invalidation on CDN edge nodes.',
    results: [
      'Sub-800ms page load speeds across all search filters',
      '+140% organic inbound lead conversion rate in 90 days',
      'Zero downtime migration of 40,000+ active listings',
    ],
    caseStudy: {
      summary: 'Replacing an antiquated WordPress architecture with a high-performance React and Node.js application, resulting in a 140% conversion surge and sub-second page loads.',
      challenge: 'Legacy WordPress backend suffering from 5+ second load times and unscalable database indexing across 40,000+ UK property listings. Heavy traffic during listing drop hours caused checkout drop-offs and listing sync failures.',
      solution: 'Re-engineered from scratch with Next.js, Node.js, and PostgreSQL with PostGIS for sub-second spatial queries. Added real-time WebSocket agent lead dispatching and automated cache invalidation on CDN edge nodes.',
      results: 'Sub-800ms page load speeds across all search filters. 140% organic inbound lead conversion boost in 90 days. Zero downtime migration of 40,000+ active property listings.',
      gallery: [
        {
          src: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80',
          alt: 'Estates Direct Search Interface',
          caption: 'Interactive map and filtering architecture delivering sub-second query times.',
        },
        {
          src: 'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?auto=format&fit=crop&w=1200&q=80',
          alt: 'Agent Management Console',
          caption: 'Agent management portal with real-time lead routing and analytics.',
        },
        {
          src: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=80',
          alt: 'Property Performance Analytics',
          caption: 'Real-time performance metrics and listing visibility monitoring.',
        },
      ],
    },
  },
  {
    id: 'automotive-brand',
    slug: 'automotive-brand-identity-motion',
    category: 'Creative & Branding',
    filterCat: 'Creative',
    title: 'Automotive Brand Identity & 3D Motion Ads',
    client: 'Veloce Motors DE',
    shortDescription: 'Complete brand redesign, comprehensive design system, and a suite of 3D motion advertisement teasers for digital launch.',
    description: 'Complete brand redesign, comprehensive design system, and a suite of 3D motion advertisement teasers for digital launch.',
    cardImage: {
      src: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=1200&q=80',
      alt: 'Veloce Motors 3D Motion Graphics & Brand Concept',
    },
    img: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=1200&q=80',
    previewUrl: 'https://veloce-motors.demo',
    projectUrl: 'https://veloce-motors.demo',
    published: true,
    order: 1,
    tags: ['Brand Identity', 'Figma', 'After Effects', '3D Animation', 'Motion Design'],
    challenge: 'A modern electric performance startup needed a visual identity that felt aggressive, premium, and distinct from legacy automotive competitors.',
    solution: 'Engineered a modern typographic identity system, comprehensive Figma design tokens, and three 30-second 4K 3D motion trailers in Cinema 4D and After Effects.',
    results: [
      'Generated 2.4M organic impressions across initial social launch',
      'Complete 120-page brand guidelines and vector assets delivered',
      'Adopted across digital, print, and in-vehicle UI touchpoints',
    ],
    caseStudy: {
      summary: 'Delivered an aggressive, high-contrast visual design system and photorealistic 3D motion assets for an electric performance vehicle rollout.',
      challenge: 'A modern electric performance startup needed a visual identity that felt aggressive, premium, and distinct from legacy automotive competitors.',
      solution: 'Engineered a modern typographic identity system, comprehensive Figma design tokens, and three 30-second 4K 3D motion trailers in Cinema 4D and After Effects.',
      results: 'Generated 2.4M organic impressions across initial social launch. Complete 120-page brand guidelines and vector assets delivered. Adopted across digital, print, and in-vehicle UI touchpoints.',
      gallery: [
        {
          src: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=1200&q=80',
          alt: 'Veloce Motors Visual Identity',
          caption: 'High-contrast typography and digital brand design system.',
        },
        {
          src: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
          alt: '3D Motion Reel Still',
          caption: 'Photorealistic vehicle motion teaser and lighting study.',
        },
      ],
    },
  },
  {
    id: 'hospital-bi-dashboard',
    slug: 'executive-sales-bi-analytics-suite',
    category: 'AI & Data Solutions',
    filterCat: 'AI & Data',
    title: 'Executive Sales BI & Analytics Suite',
    client: 'Titan Healthcare Systems',
    shortDescription: 'Integrated fragmented hospital SQL data stores into a unified executive PowerBI dashboard with automated weekly KPI reports.',
    description: 'Integrated fragmented hospital SQL data stores into a unified executive PowerBI dashboard with automated weekly KPI reports.',
    cardImage: {
      src: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80',
      alt: 'Titan Healthcare Business Intelligence Dashboard',
    },
    img: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80',
    previewUrl: 'https://titan-bi.demo',
    projectUrl: 'https://titan-bi.demo',
    published: true,
    order: 2,
    tags: ['PowerBI', 'SQL', 'Python', 'ETL Pipelines', 'Data Automation'],
    challenge: 'Executive leadership spent 12+ manual hours weekly compiling disparate spreadsheets with inconsistent financial figures and delayed admissions tracking.',
    solution: 'Engineered automated Python ETL pipelines syncing multiple regional SQL databases directly into an interactive PowerBI executive console with role-based access.',
    results: [
      'Saved 12+ administrative hours every single week',
      'Real-time automated alerting for revenue metric anomalies',
      'Adopted by 35+ regional hospital department heads',
    ],
    caseStudy: {
      summary: 'Integrated fragmented operational data stores into a unified executive BI suite with anomaly alerting and automated reporting.',
      challenge: 'Executive leadership spent 12+ manual hours weekly compiling disparate spreadsheets with inconsistent financial figures and delayed admissions tracking.',
      solution: 'Engineered automated Python ETL pipelines syncing multiple regional SQL databases directly into an interactive PowerBI executive console with role-based access.',
      results: 'Saved 12+ administrative hours every single week. Real-time automated alerting for revenue metric anomalies. Adopted by 35+ regional hospital department heads.',
      gallery: [
        {
          src: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80',
          alt: 'Executive BI Dashboard Console',
          caption: 'Consolidated view of revenue cycle, bed capacity, and department margins.',
        },
      ],
    },
  },
  {
    id: 'saas-fintech-redesign',
    slug: 'enterprise-fintech-trading-console',
    category: 'Web Development',
    filterCat: 'Development',
    title: 'Enterprise FinTech Trading Console',
    client: 'Apex FinTech US',
    shortDescription: 'Complete architectural redesign of a high-throughput financial trading console for enterprise institutional traders.',
    description: 'Complete architectural redesign of a high-throughput financial trading console for enterprise institutional traders.',
    cardImage: {
      src: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1200&q=80',
      alt: 'Enterprise Trading Console Interface',
    },
    img: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1200&q=80',
    previewUrl: 'https://apex-trading.demo',
    projectUrl: 'https://apex-trading.demo',
    published: true,
    order: 3,
    tags: ['React', 'TypeScript', 'WebSockets', 'Tailwind', 'High Throughput'],
    challenge: 'Dense financial data tables causing heavy browser lag and frame drops during live market volatility spikes.',
    solution: 'Rebuilt using virtualized React tables, WebSocket state managers, and dark-mode high-contrast UI components.',
    results: [
      'Maintained steady 60 FPS even under 1,000+ live tick events/sec',
      '40% reduction in user operational execution errors',
      'Successfully deployed across 200+ enterprise broker accounts',
    ],
    caseStudy: {
      summary: 'High-throughput institutional trading console re-engineered with virtualized rendering and WebSocket feeds for zero frame drops.',
      challenge: 'Dense financial data tables causing heavy browser lag and frame drops during live market volatility spikes.',
      solution: 'Rebuilt using virtualized React tables, WebSocket state managers, and dark-mode high-contrast UI components.',
      results: 'Maintained steady 60 FPS even under 1,000+ live tick events/sec. 40% reduction in user operational execution errors. Successfully deployed across 200+ enterprise broker accounts.',
      gallery: [
        {
          src: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1200&q=80',
          alt: 'Apex Trading Terminal',
          caption: 'Real-time order book and live streaming execution terminal.',
        },
      ],
    },
  },
  {
    id: 'ai-logistics-bot',
    slug: 'autonomous-logistics-customer-support-ai',
    category: 'AI Solutions & Automation',
    filterCat: 'AI & Data',
    title: 'Autonomous Logistics Customer Support AI',
    client: 'LogiXpress Logistics',
    shortDescription: 'Custom OpenAI & Python automation system resolving tracking inquiries over WhatsApp and email without human staff.',
    description: 'Custom OpenAI & Python automation system resolving tracking inquiries over WhatsApp and email without human staff.',
    cardImage: {
      src: 'https://images.unsplash.com/photo-1677442135703-1787eea5ce01?auto=format&fit=crop&w=1200&q=80',
      alt: 'Logistics AI Automation System',
    },
    img: 'https://images.unsplash.com/photo-1677442135703-1787eea5ce01?auto=format&fit=crop&w=1200&q=80',
    previewUrl: 'https://logixpress-ai.demo',
    projectUrl: 'https://logixpress-ai.demo',
    published: true,
    order: 4,
    tags: ['OpenAI', 'Python', 'WhatsApp API', 'Automation', 'FastAPI'],
    challenge: 'Customer service department overwhelmed with 800+ repetitive tracking status inquiries every day.',
    solution: 'Deployed an autonomous OpenAI agent integrated with WhatsApp Business API and the central ERP database.',
    results: [
      '78% of incoming inquiries resolved instantly without human intervention',
      'Average response time dropped from 4 hours to under 6 seconds',
      'Customer satisfaction rating increased to 4.8 / 5.0',
    ],
    caseStudy: {
      summary: 'Automated 78% of incoming logistics inquiries with a custom fine-tuned OpenAI agent connected to ERP shipping records.',
      challenge: 'Customer service department overwhelmed with 800+ repetitive tracking status inquiries every day.',
      solution: 'Deployed an autonomous OpenAI agent integrated with WhatsApp Business API and the central ERP database.',
      results: '78% of incoming inquiries resolved instantly without human intervention. Average response time dropped from 4 hours to under 6 seconds. Customer satisfaction rating increased to 4.8 / 5.0.',
      gallery: [
        {
          src: 'https://images.unsplash.com/photo-1677442135703-1787eea5ce01?auto=format&fit=crop&w=1200&q=80',
          alt: 'LogiXpress Support Dashboard',
          caption: 'Automated shipment query triage and escalation queue.',
        },
      ],
    },
  },
  {
    id: 'ecommerce-brand-kit',
    slug: 'ecommerce-brand-mobile-ui-kit',
    category: 'Creative & UI/UX',
    filterCat: 'Creative',
    title: 'E-Commerce Brand & Mobile UI Kit',
    client: 'Nexus Global Goods',
    shortDescription: 'Comprehensive branding system, responsive Shopify theme design, and iOS application UI mockups.',
    description: 'Comprehensive branding system, responsive Shopify theme design, and iOS application UI mockups.',
    cardImage: {
      src: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1200&q=80',
      alt: 'E-Commerce Brand System & Packaging',
    },
    img: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1200&q=80',
    previewUrl: 'https://nexus-goods.demo',
    projectUrl: 'https://nexus-goods.demo',
    published: true,
    order: 5,
    tags: ['UI/UX', 'Figma', 'Brand Identity', 'Shopify', 'Mobile Design'],
    challenge: 'Expanding brand needed a coherent, luxury identity across mobile, packaging, and web storefront.',
    solution: 'Designed comprehensive visual design system, custom Shopify liquid templates, and Figma mobile app prototype.',
    results: [
      'Shopify storefront launch generated $280K in first 30 days',
      'Mobile checkout drop-off decreased by 28%',
      'Complete vector asset and packaging design package delivered',
    ],
    caseStudy: {
      summary: 'Unified mobile and web e-commerce design system that generated $280K in initial monthly sales with a 28% drop in checkout friction.',
      challenge: 'Expanding brand needed a coherent, luxury identity across mobile, packaging, and web storefront.',
      solution: 'Designed comprehensive visual design system, custom Shopify liquid templates, and Figma mobile app prototype.',
      results: 'Shopify storefront launch generated $280K in first 30 days. Mobile checkout drop-off decreased by 28%. Complete vector asset and packaging design package delivered.',
      gallery: [
        {
          src: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1200&q=80',
          alt: 'Nexus Brand Packaging',
          caption: 'Custom unboxing experience and packaging guidelines.',
        },
      ],
    },
  },
];

export const getValidProjects = (siteContent?: any): Project[] => {
  if (Array.isArray(siteContent?.workProjects)) {
    return siteContent.workProjects
      .map((p: any, idx: number) => normalizeProject(p, idx))
      .sort((a: Project, b: Project) => (a.order ?? 0) - (b.order ?? 0));
  }
  if (siteContent?.workSource === 'work') {
    return [];
  }
  return PROJECTS.map((p, idx) => normalizeProject(p, idx));
};

/** Legacy CMS case study -> Project, exactly as the home page shows it. */
const legacyToProject = (cs: SiteCaseStudy, idx: number): Project =>
  normalizeProject({
    id: cs.slug || cs.id,
    category: cs.category || 'Web Development',
    filterCat: cs.category?.includes('Design') || cs.category?.includes('Brand') ? 'Creative' : cs.category?.includes('AI') ? 'AI & Data' : 'Development',
    title: cs.title,
    client: cs.client,
    description: cs.summary,
    shortDescription: cs.summary,
    cardImage: {
      src: formatImageUrl(cs.imageUrl, cs.category),
      alt: cs.title,
    },
    challenge: cs.challenge || '',
    solution: cs.solution || '',
    results: cs.impactMetric ? [`${cs.impactMetric} ${cs.impactLabel || ''}`.trim()] : [],
    tags: cs.tags || [],
    img: formatImageUrl(cs.imageUrl, cs.category),
    projectUrl: cs.projectUrl || '',
    published: true,
    order: idx,
  }, idx);

/**
 * Projects shown on the home page "Work" section and /work (/portfolio).
 * - Whenever `siteContent.workProjects` has been saved as an array (even empty `[]`)
 *   or `workSource === 'work'`, `workProjects` is the single source of truth.
 * - Defaults / legacy `caseStudies` are only used when the Work CMS has never saved.
 */
export const getShowcaseProjects = (siteContent?: Partial<SiteContent> | null): Project[] => {
  if (hasSavedWorkProjects(siteContent) || siteContent?.workSource === 'work') {
    return getValidProjects(siteContent);
  }
  const legacy: SiteCaseStudy[] = siteContent?.caseStudies || [];
  if (legacy.length === 0) return getValidProjects(siteContent);
  return legacy.map(legacyToProject);
};

const truncateAtWord = (text: string, max: number): string => {
  const clean = (text || '').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:–—-]+$/, '')}…`;
};

const getLegacyMatchKeys = (cs: SiteCaseStudy, titleSlug: string): string[] => {
  const csSlug = cs.slug?.trim() || '';
  const csId = cs.id?.trim() || '';
  return Array.from(
    new Set(
      [
        titleSlug,
        csSlug,
        csId,
        csId ? `${csId}-home` : '',
        csSlug ? `${csSlug}-home` : '',
      ].filter(Boolean)
    )
  );
};

const toImportedProject = (cs: SiteCaseStudy, idx: number, assignedId: string): Project => {
  const converted = legacyToProject(cs, idx);
  const summary = (converted.description || converted.shortDescription || '').trim();
  return {
    ...converted,
    id: assignedId,
    shortDescription: truncateAtWord(summary, 140),
    description: truncateAtWord(summary, 140),
    caseStudy: normalizeCaseStudy({
      summary: truncateAtWord(summary, 280),
      challenge: converted.challenge || '',
      solution: converted.solution || '',
      results: (converted.results || []).join('\n'),
      gallery: [],
    }),
  };
};

const mergeEmptyFieldsFromLegacy = (
  existing: Project,
  cs: SiteCaseStudy,
  converted: Project
): Project => {
  let next: Project | null = null;
  const ensureNext = () => {
    if (!next) next = { ...existing };
    return next;
  };

  const legacyImage = (cs.imageUrl || '').trim() ? converted.cardImage.src : '';
  if (!(existing.cardImage?.src?.trim() || existing.img?.trim()) && legacyImage) {
    const target = ensureNext();
    target.cardImage = {
      src: legacyImage,
      alt: existing.cardImage?.alt?.trim() || existing.title,
    };
    target.img = legacyImage;
  }

  const legacyUrl = (converted.previewUrl || converted.projectUrl || '').trim();
  if (!(existing.previewUrl?.trim() || existing.projectUrl?.trim()) && legacyUrl) {
    const target = ensureNext();
    target.previewUrl = legacyUrl;
    target.projectUrl = legacyUrl;
  }

  const legacySummary = (cs.summary || '').trim();
  if (legacySummary) {
    if (!existing.shortDescription?.trim()) {
      ensureNext().shortDescription = truncateAtWord(legacySummary, 140);
    }
    if (!existing.description?.trim()) {
      ensureNext().description = truncateAtWord(legacySummary, 140);
    }
    if (existing.caseStudy && !existing.caseStudy.summary?.trim()) {
      const target = ensureNext();
      target.caseStudy = {
        ...existing.caseStudy,
        summary: truncateAtWord(legacySummary, 280),
      };
    }
  }

  return next || existing;
};

/**
 * Legacy home-page projects that are not yet in the saved Work list.
 * Matches on title slug, cs.slug, cs.id, or "-home"-suffixed id so
 * already-imported or same-slug projects are not duplicated.
 */
export const getLegacyProjectsToImport = (siteContent?: Partial<SiteContent> | null): Project[] => {
  const legacy: SiteCaseStudy[] = siteContent?.caseStudies || [];
  const existing: Project[] = (siteContent?.workProjects || []).map((p, i) => normalizeProject(p, i));
  const existingKeys = new Set<string>();
  const takenIds = new Set<string>();
  for (const p of existing) {
    if (p.slug) existingKeys.add(p.slug);
    if (p.id) {
      existingKeys.add(p.id);
      takenIds.add(p.id);
    }
  }

  const toImport: Project[] = [];
  legacy.forEach((cs, idx) => {
    const converted = legacyToProject(cs, idx);
    const keys = getLegacyMatchKeys(cs, converted.slug);
    if (keys.some((k) => existingKeys.has(k))) return;

    let assignedId = converted.id || converted.slug || `cs-${idx + 1}`;
    if (takenIds.has(assignedId)) assignedId = `${assignedId}-home`;
    let suffix = 2;
    while (takenIds.has(assignedId)) {
      assignedId = `${converted.id}-home-${suffix++}`;
    }

    takenIds.add(assignedId);
    keys.forEach((k) => existingKeys.add(k));
    existingKeys.add(assignedId);
    toImport.push(toImportedProject(cs, idx, assignedId));
  });

  return toImport;
};

/**
 * Idempotent, non-destructive Work import:
 * - Starts from saved `siteContent.workProjects` only (never injects hardcoded PROJECTS).
 * - Preserves existing projects' `published` and `order`, filling only empty
 *   image / previewUrl / summary fields when matched by title slug, cs.slug, or cs.id.
 * - Appends unmatched legacy items with `slug = toSlug(cs.title)`.
 */
export const buildHomeImportList = (siteContent?: Partial<SiteContent> | null): { list: Project[]; added: number } => {
  const legacy: SiteCaseStudy[] = siteContent?.caseStudies || [];
  const result: Project[] = (siteContent?.workProjects || [])
    .map((p, i) => normalizeProject(p, i))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const takenIds = new Set(result.map((p) => p.id));
  let nextOrder =
    result.length > 0
      ? Math.max(...result.map((p, i) => (typeof p.order === 'number' ? p.order : i))) + 1
      : 0;
  let added = 0;

  legacy.forEach((cs, idx) => {
    const converted = legacyToProject(cs, idx);
    const keys = getLegacyMatchKeys(cs, converted.slug);
    const matchIdx = result.findIndex((p) => keys.includes(p.slug) || keys.includes(p.id));

    if (matchIdx !== -1) {
      result[matchIdx] = mergeEmptyFieldsFromLegacy(result[matchIdx], cs, converted);
      return;
    }

    let assignedId = converted.id || converted.slug || `cs-${idx + 1}`;
    if (takenIds.has(assignedId)) assignedId = `${assignedId}-home`;
    let suffix = 2;
    while (takenIds.has(assignedId)) {
      assignedId = `${converted.id}-home-${suffix++}`;
    }
    takenIds.add(assignedId);

    const imported = toImportedProject(cs, idx, assignedId);
    imported.order = nextOrder++;
    result.push(imported);
    added += 1;
  });

  return {
    list: result,
    added,
  };
};

/**
 * Resolves a /work/:slug or /portfolio/:slug param.
 * When Work projects have been saved (or `workSource === 'work'`), resolves strictly
 * against `workProjects` so deleted cards return undefined (404) instead of falling back
 * to legacy case studies.
 */
export const findProjectBySlug = (siteContent: Partial<SiteContent> | null | undefined, slug?: string): Project | undefined => {
  if (!slug) return undefined;
  const matches = (p: Project) => p.slug === slug || p.id === slug;
  if (hasSavedWorkProjects(siteContent) || siteContent?.workSource === 'work') {
    return getValidProjects(siteContent).find(matches);
  }

  const direct = getValidProjects(siteContent).find(matches) || getShowcaseProjects(siteContent).find(matches);
  if (direct) return direct;

  // Old-style URL using a legacy entry's own slug/id before Work CMS has saved
  const legacy = (siteContent?.caseStudies || []).find((cs) => cs.slug === slug || cs.id === slug);
  if (!legacy) return undefined;
  const target = toSlug(legacy.title || '');
  const matchesLegacyAlias = (p: Project) =>
    p.slug === target ||
    p.id === legacy.id ||
    p.id === `${legacy.id}-home` ||
    (legacy.slug ? p.slug === legacy.slug || p.id === legacy.slug : false);
  return getShowcaseProjects(siteContent).find(matchesLegacyAlias)
    || getValidProjects(siteContent).find(matchesLegacyAlias);
};
