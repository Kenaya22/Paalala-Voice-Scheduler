/* Thin wrapper around the Web Speech API (SpeechRecognition). */

interface RecResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecEvent {
  resultIndex: number;
  results: ArrayLike<RecResult>;
}
interface Rec {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: RecEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type RecCtor = new () => Rec;

function ctor(): RecCtor | undefined {
  const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export const speechSupported = () => typeof window !== 'undefined' && !!ctor();

export interface ListenHandlers {
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

const ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone is blocked. Allow it in your browser settings, or type instead.',
  'service-not-allowed': 'Voice is not available in this browser. You can type instead.',
  'no-speech': 'Walang narinig. Try again, or type it.',
  'audio-capture': 'No microphone found. You can type instead.',
  network: 'Voice needs internet in this browser. You can type instead.'
};

let current: Rec | null = null;

export function startListening(lang: string, h: ListenHandlers): () => void {
  const C = ctor();
  if (!C) {
    h.onError('Voice input works best in Chrome. You can type instead.');
    h.onEnd();
    return () => {};
  }
  current?.abort();
  const rec = new C();
  current = rec;
  rec.lang = lang;
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  let finalText = '';
  rec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += r[0].transcript;
      else interim += r[0].transcript;
    }
    h.onInterim((finalText + ' ' + interim).trim());
  };
  rec.onerror = (e) => {
    if (e.error !== 'aborted') h.onError(ERRORS[e.error] ?? `Voice error: ${e.error}`);
  };
  rec.onend = () => {
    if (current === rec) current = null;
    if (finalText.trim()) h.onFinal(finalText.trim());
    h.onEnd();
  };
  try {
    rec.start();
  } catch {
    h.onError('Could not start the microphone.');
    h.onEnd();
  }
  return () => rec.stop();
}

export function stopListening() {
  current?.stop();
}
