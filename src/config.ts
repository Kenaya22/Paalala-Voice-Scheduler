import creatorArt from './assets/creator.webp';
import splashArt from './assets/splash.webp';
import iconArt from './assets/icon-192.png';

export const ICON: string = iconArt;

/** App + developer info shown on the Developer page. Edit these to put your own name. */
export const APP = {
  name: 'Paalala: Voice Scheduler',
  version: '2.2.0',
  tagline: 'Sabihin mo, ipapaalala ko.',
  repo: 'https://github.com/Kenaya22/Paalala-Voice-Scheduler',
  site: 'https://kenaya22.github.io/Paalala-Voice-Scheduler/'
};

export const DEVELOPER = {
  name: 'K&A Studios',
  initials: 'K&A',
  role: 'The studio behind Paalala',
  location: 'Philippines',
  github: 'https://github.com/Kenaya22'
};

declare const __BUILD_TIME__: string;
export const BUILD_TIME: string = typeof __BUILD_TIME__ !== 'undefined' ? __BUILD_TIME__ : 'dev';

/**
 * Artwork by K&A Studios (src/assets). Set a value to '' to use the drawn SVG/CSS version instead.
 */
export const ART = {
  creator: creatorArt as string,
  splash: splashArt as string
};
