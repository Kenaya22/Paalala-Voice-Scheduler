import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';
import { useAccount } from './auth/account';
import { useData } from './store/store';

// People who used Paalala before accounts existed keep going as guests.
{
  const acc = useAccount.getState();
  if (!acc.signedIn && !acc.guest && !acc.profile && !acc.local && useData.getState().onboarded) acc.set({ guest: true });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Offline use + notification buttons (service worker). Skipped in dev.
if ('serviceWorker' in navigator && import.meta.env.PROD) registerSW({ immediate: true });

// Voices load asynchronously in Chrome; touch the list early.
window.speechSynthesis?.getVoices();
