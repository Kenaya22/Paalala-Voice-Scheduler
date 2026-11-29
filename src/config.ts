/** App + developer info shown on the Developer page. Edit these to put your own name. */
export const APP = {
  name: 'Paalala: Voice Scheduler',
  version: '2.0.0',
  tagline: 'Sabihin mo, ipapaalala ko.',
  repo: 'https://github.com/Kenaya22/Paalala-Voice-Scheduler',
  site: 'https://kenaya22.github.io/Paalala-Voice-Scheduler/'
};

export const DEVELOPER = {
  name: 'Paalala Developer',
  role: 'Design, voice parser and app',
  location: 'Philippines',
  github: 'https://github.com/Kenaya22'
};

declare const __BUILD_TIME__: string;
export const BUILD_TIME: string = typeof __BUILD_TIME__ !== 'undefined' ? __BUILD_TIME__ : 'dev';
