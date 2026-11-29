import { useRef } from 'react';
import { Mic, Square } from 'lucide-react';
import { useVoice } from '../app/hooks';
import { useUI } from '../store/ui';

/**
 * Hold to talk, or tap once (it stops by itself when you pause).
 * Space/Enter work on desktop.
 */
export function MicButton({ size = 'lg', light = false }: { size?: 'lg' | 'sm'; light?: boolean }) {
  const { listening, start, stop, supported } = useVoice();
  const showToast = useUI((s) => s.showToast);
  const downAt = useRef(0);
  const big = size === 'lg';
  const dim = big ? 'h-24 w-24' : 'h-12 w-12';

  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    downAt.current = Date.now();
    if (!supported) {
      showToast('Voice works best in Chrome or on Android. You can always type below.');
      return;
    }
    if (listening) stop();
    else start();
  };
  const onUp = () => {
    // released after a long press = hold-to-talk: stop now
    if (listening && Date.now() - downAt.current > 500) stop();
  };

  return (
    <div className={`relative ${dim} shrink-0`}>
      {listening && (
        <>
          <span className="mic-ring" />
          <span className="mic-ring" />
          <span className="mic-ring" />
          <span className="mic-spin z-20" aria-hidden />
        </>
      )}
      <button
        type="button"
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerLeave={onUp}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            if (!supported) showToast('Voice works best in Chrome. You can type below.');
            else if (listening) stop();
            else start();
          }
        }}
        onContextMenu={(e) => e.preventDefault()}
        aria-pressed={listening}
        aria-label={listening ? 'Stop listening' : 'Hold or tap to speak'}
        className={`mic-core ${light ? 'on-light' : 'text-white'} relative z-10 flex ${dim} touch-none select-none items-center justify-center rounded-full transition-transform hover:scale-[1.04] active:scale-95`}
      >
        {listening ? <Square size={big ? 30 : 18} fill="currentColor" /> : <Mic size={big ? 40 : 22} />}
      </button>
    </div>
  );
}
