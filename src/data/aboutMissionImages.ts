import foundersDuoWebp from '../assets/founders_duo.webp';

export interface AboutMissionPhoto {
  id: string;
  lightSrc: string;
  darkSrc: string;
  width: number;
  height: number;
  alt: string;
  placement: 'left-top' | 'left-bottom' | 'right-top' | 'right-mid' | 'right-bottom';
  mobileVisible: boolean;
}

/**
 * Photos displayed around the About page Mission hero.
 * All assets are local repo images under 80 KB; empty alt marks decorative collage frames.
 */
export const ABOUT_MISSION_IMAGES: AboutMissionPhoto[] = [
  {
    id: 'founders-squad',
    lightSrc: foundersDuoWebp,
    darkSrc: foundersDuoWebp,
    width: 900,
    height: 1050,
    alt: '',
    placement: 'left-top',
    mobileVisible: true,
  },
  {
    id: 'engineering-delivery',
    lightSrc: '/images/hero/light/fullstack-light.webp',
    darkSrc: '/images/hero/dark/fullstack-dark.webp',
    width: 1086,
    height: 1448,
    alt: '',
    placement: 'left-bottom',
    mobileVisible: true,
  },
  {
    id: 'brand-craft',
    lightSrc: '/images/hero/light/branding-light.webp',
    darkSrc: '/images/hero/dark/branding-dark.webp',
    width: 1086,
    height: 1448,
    alt: '',
    placement: 'right-top',
    mobileVisible: true,
  },
  {
    id: 'ai-systems',
    lightSrc: '/images/hero/light/ai-light.webp',
    darkSrc: '/images/hero/dark/ai-dark.webp',
    width: 1086,
    height: 1448,
    alt: '',
    placement: 'right-mid',
    mobileVisible: false,
  },
  {
    id: 'bi-delivery',
    lightSrc: '/images/hero/light/bi-light.webp',
    darkSrc: '/images/hero/dark/bi-dark.webp',
    width: 1086,
    height: 1448,
    alt: '',
    placement: 'right-bottom',
    mobileVisible: false,
  },
];
