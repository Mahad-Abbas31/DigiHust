import foundersDuoWebp from '../assets/founders_duo.webp';

export interface AboutMissionPhoto {
  id: string;
  src: string;
  width: number;
  height: number;
  alt: string;
}

/**
 * Authentic founders portrait displayed inside the About Mission bento grid.
 */
export const ABOUT_MISSION_FOUNDERS_PHOTO: AboutMissionPhoto = {
  id: 'founders-squad',
  src: foundersDuoWebp,
  width: 900,
  height: 1050,
  alt: 'DigiHust founders',
};
