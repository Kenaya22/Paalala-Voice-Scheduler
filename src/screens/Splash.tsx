import { motion } from 'framer-motion';
import { APP, ART } from '../config';
import { useReducedMotion } from '../app/hooks';

/** The mic logo (SVG), shared by both versions of the loading page. */
function Logo({ size, reduce }: { size: string; reduce: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 128 128"
      className="relative z-10 drop-shadow-[0_0_40px_rgba(139,92,246,0.7)]"
      style={{ width: size, height: size }}
      initial={reduce ? false : { scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 180, damping: 14 }}
      aria-hidden
    >
      <defs>
        <linearGradient id="sg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#A78BFA" />
          <stop offset="1" stopColor="#6D28D9" />
        </linearGradient>
      </defs>
      <circle cx="64" cy="64" r="60" fill="url(#sg)" />
      <rect x="51" y="30" width="26" height="44" rx="13" fill="#fff" />
      <path d="M40 62a24 24 0 0 0 48 0" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <path d="M64 86v12m-12 0h24" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
    </motion.svg>
  );
}

function Words({ reduce }: { reduce: boolean }) {
  return (
    <>
      <motion.h1
        className="text-[34px] font-semibold tracking-tight text-white drop-shadow-[0_2px_12px_rgba(20,10,60,0.6)]"
        initial={reduce ? false : { y: 10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.15 }}
      >
        Paalala
      </motion.h1>
      <motion.p className="mt-1 text-[16px] text-violet-100" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
        {APP.tagline}
      </motion.p>
    </>
  );
}

function Bar({ reduce }: { reduce: boolean }) {
  return (
    <>
      <div className="h-1.5 w-48 overflow-hidden rounded-full bg-white/15" aria-hidden>
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-violet-300 via-fuchsia-200 to-amber-200"
          initial={{ width: '0%' }}
          animate={{ width: '100%' }}
          transition={{ duration: reduce ? 0.2 : 1.1, ease: 'easeInOut' }}
        />
      </div>
      <p className="mt-3 text-[12px] text-violet-200/90">Inihahanda ang araw mo… · v{APP.version}</p>
    </>
  );
}

/** Loading page: K&A Studios night-sky art with the mic logo in the glowing circle. */
export function Splash({ leaving }: { leaving: boolean }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className="fixed inset-0 z-[60] overflow-hidden text-center"
      style={{ background: '#1E1B4B' }}
      initial={{ opacity: 1 }}
      animate={{ opacity: leaving ? 0 : 1 }}
      transition={{ duration: 0.35 }}
      role="status"
      aria-live="polite"
      aria-label="Loading Paalala"
    >
      {ART.splash ? (
        <>
          {/* blurred fill for screens that are wider or taller than the art */}
          <div className="absolute inset-0 scale-110 blur-2xl" style={{ background: `url(${ART.splash}) center / cover` }} aria-hidden />
          {/* the art itself, kept at its own shape so the circle lines up with the logo */}
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{ width: 'min(100vw, calc(100dvh * 652 / 1240))', aspectRatio: '652 / 1240', background: `url(${ART.splash}) center / cover` }}
          >
            <div className="absolute flex items-center justify-center" style={{ left: '49.7%', top: '29.3%', width: '30%', aspectRatio: '1', transform: 'translate(-50%, -50%)' }}>
              {!reduce && (
                <>
                  <span className="mic-ring" style={{ background: 'rgb(196 181 253 / 0.35)' }} />
                  <span className="mic-ring" style={{ background: 'rgb(196 181 253 / 0.35)' }} />
                </>
              )}
              <Logo size="78%" reduce={reduce} />
            </div>
            <div className="absolute inset-x-0 flex flex-col items-center px-6" style={{ top: '47%' }}>
              <Words reduce={reduce} />
            </div>
            <div className="absolute inset-x-0 flex flex-col items-center" style={{ top: '64%' }}>
              <Bar reduce={reduce} />
            </div>
          </div>
        </>
      ) : (
        <div className="flex h-full flex-col items-center justify-center px-6" style={{ background: 'radial-gradient(120% 80% at 50% 30%, #2E1F6B 0%, #120C2E 55%, #0B0820 100%)' }}>
          <div className="relative h-32 w-32">
            {!reduce && (
              <>
                <span className="mic-ring" style={{ background: 'rgb(139 92 246 / 0.35)' }} />
                <span className="mic-ring" style={{ background: 'rgb(139 92 246 / 0.35)' }} />
              </>
            )}
            <Logo size="8rem" reduce={reduce} />
          </div>
          <div className="mt-8">
            <Words reduce={reduce} />
          </div>
          <div className="mt-10 flex flex-col items-center">
            <Bar reduce={reduce} />
          </div>
        </div>
      )}
    </motion.div>
  );
}
