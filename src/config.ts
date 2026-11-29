/** App + developer info shown on the Developer page. Edit these to put your own name. */
export const APP = {
  name: 'Paalala: Voice Scheduler',
  version: '2.1.0',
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
 * Optional artwork. Put the generated images in public/art/ and set the paths,
 * e.g. creator: 'art/creator.webp'. Empty = the drawn (SVG/CSS) version is used.
 */
export const ART = {
  creator: '',
  splash: ''
};
