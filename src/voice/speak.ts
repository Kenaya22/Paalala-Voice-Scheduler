/* Voice replies with speechSynthesis (text-to-speech). */

function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  const base = lang.split('-')[0];
  return (
    voices.find((v) => v.lang === lang) ??
    voices.find((v) => v.lang.startsWith(base)) ??
    voices.find((v) => v.lang === 'en-PH') ??
    voices.find((v) => v.lang.startsWith('en'))
  );
}

export const ttsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export function speak(text: string, lang: string, onEnd?: () => void) {
  if (!ttsSupported() || !text) {
    onEnd?.();
    return;
  }
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const v = pickVoice(lang);
  if (v) {
    u.voice = v;
    u.lang = v.lang;
  } else u.lang = lang;
  u.rate = 1;
  u.pitch = 1;
  if (onEnd) {
    // Chrome sometimes never fires onend; fall back to a length-based timer.
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      onEnd();
    };
    u.onend = finish;
    u.onerror = finish;
    window.setTimeout(finish, 1500 + text.length * 85);
  }
  synth.speak(u);
}

export function stopSpeaking() {
  if (ttsSupported()) window.speechSynthesis.cancel();
}
