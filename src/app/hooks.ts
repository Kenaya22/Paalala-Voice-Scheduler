import { useEffect, useState, useCallback } from 'react';
import { useData } from '../store/store';
import { useUI } from '../store/ui';
import { startListening, stopListening, speechSupported } from '../voice/recognizer';
import { stopSpeaking } from '../voice/speak';
import { runCommand } from './commands';

/** Current time, refreshed every `ms`. */
export function useNow(ms = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

export function useVoice() {
  const listening = useUI((s) => s.listening);
  const lang = useData((s) => s.settings.lang);
  const start = useCallback(() => {
    const ui = useUI.getState();
    if (ui.listening) return;
    stopSpeaking();
    ui.set({ listening: true, transcript: '' });
    startListening(lang, {
      onInterim: (t) => useUI.getState().set({ transcript: t }),
      onFinal: (t) => runCommand(t, 'voice'),
      onError: (m) => useUI.getState().showToast(m),
      onEnd: () => useUI.getState().set({ listening: false })
    });
  }, [lang]);
  const stop = useCallback(() => stopListening(), []);
  const toggle = useCallback(() => (useUI.getState().listening ? stop() : start()), [start, stop]);
  return { listening, start, stop, toggle, supported: speechSupported() };
}

export function useReducedMotion(): boolean {
  const [r, setR] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  useEffect(() => {
    const m = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const f = () => setR(m.matches);
    m?.addEventListener('change', f);
    return () => m?.removeEventListener('change', f);
  }, []);
  return r;
}
