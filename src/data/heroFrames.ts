/**
 * ============================================================================
 * Hero Media Frames Configuration
 * ============================================================================
 * Asset placement and specifications:
 * 1. Place theme-paired assets inside `public/images/hero/light/` and `public/images/hero/dark/`.
 * 2. Reference them using root-relative paths like `"/images/hero/light/branding-light.webp"`.
 * 3. Dimensions: 1086x1448px (3:4) WebP still images.
 * 4. Leaving `light` or `dark` empty displays the clean architectural placeholder automatically.
 * ============================================================================
 */

export type HeroFrame = {
  id: string;
  serviceNumber: string;
  column: 'up' | 'down';
  label: string;
  labelKey?: string;
  shortLabel?: string;
  alt: string;
  light: string;
  dark: string;
};

export const HERO_FRAMES: HeroFrame[] = [
  // ── Column "up" (moves upward) ─────────────────────────────────────────────
  {
    id: 'graphic-design',
    serviceNumber: '01',
    column: 'up',
    label: 'Graphic Design',
    labelKey: 'orbit_service_1_name',
    shortLabel: 'Graphic Design',
    alt: 'Graphic design tools, vector bezier artwork, and color swatches showcase',
    light: '/images/hero/light/graphic-design-light.webp',
    dark: '/images/hero/dark/graphic-design-dark.webp',
  },
  {
    id: 'fullstack',
    serviceNumber: '02',
    column: 'up',
    label: 'Full Stack Development',
    labelKey: 'orbit_service_2_name',
    shortLabel: 'Full Stack',
    alt: 'Full stack development code on developer workstation screen',
    light: '/images/hero/light/fullstack-light.webp',
    dark: '/images/hero/dark/fullstack-dark.webp',
  },
  {
    id: 'seo',
    serviceNumber: '05',
    column: 'up',
    label: 'SEO',
    labelKey: 'orbit_service_5_name',
    shortLabel: 'SEO',
    alt: 'Search engine optimization and organic analytics research on laptop',
    light: '/images/hero/light/seo-light.webp',
    dark: '/images/hero/dark/seo-dark.webp',
  },
  {
    id: 'growth',
    serviceNumber: '04',
    column: 'up',
    label: 'Growth & Marketing',
    labelKey: 'orbit_service_4_name',
    shortLabel: 'Growth',
    alt: 'Growth marketing metrics and performance analytics charts',
    light: '/images/hero/light/growth-light.webp',
    dark: '/images/hero/dark/growth-dark.webp',
  },

  // ── Column "down" (moves downward) ─────────────────────────────────────────
  {
    id: 'ai',
    serviceNumber: '03',
    column: 'down',
    label: 'AI Automations',
    labelKey: 'orbit_service_3_name',
    shortLabel: 'AI Automation',
    alt: 'Abstract artificial intelligence neural network connectivity nodes',
    light: '/images/hero/light/ai-light.webp',
    dark: '/images/hero/dark/ai-dark.webp',
  },
  {
    id: 'cyber',
    serviceNumber: '06',
    column: 'down',
    label: 'Cyber Security',
    labelKey: 'orbit_service_6_name',
    shortLabel: 'Cyber Security',
    alt: 'Cyber security digital encryption lock protection concept',
    light: '/images/hero/light/cyber-light.webp',
    dark: '/images/hero/dark/cyber-dark.webp',
  },
  {
    id: 'bi',
    serviceNumber: '07',
    column: 'down',
    label: 'BI Dashboards',
    labelKey: 'orbit_service_7_name',
    shortLabel: 'BI Dashboards',
    alt: 'Business intelligence interactive dashboard analytics visualizations',
    light: '/images/hero/light/bi-light.webp',
    dark: '/images/hero/dark/bi-dark.webp',
  },
  {
    id: 'branding',
    serviceNumber: '08',
    column: 'down',
    label: 'Branding',
    labelKey: 'orbit_service_8_name',
    shortLabel: 'Branding',
    alt: 'Brand identity stationery, logo card, and color palette showcase',
    light: '/images/hero/light/branding-light.webp',
    dark: '/images/hero/dark/branding-dark.webp',
  },
];

