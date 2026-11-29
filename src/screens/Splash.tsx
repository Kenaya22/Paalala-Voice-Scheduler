import { motion } from 'framer-motion';
import { APP, ART } from '../config';
import { useReducedMotion } from '../app/hooks';

/** Loading page: glowing mic logo on a deep indigo night, drawn with SVG + CSS. */
export function Splash({ leaving }: { leaving: boolean }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden px-6 text-center"
      style={{
        background: ART.splash
          ? `linear-gradient(to bottom, rgba(11,8,32,.15), rgba(11,8,32,.55)), url(${ART.splash}) center / cover`
          : 'radial-gradient(120% 80% at 50% 30%, #2E1F6B 0%, #120C2E 55%, #0B0820 100%)'
      }}
      initial={{ opacity: 1 }}
      animate={{ opacity: leaving ? 0 : 1 }}
      transition={{ duration: 0.35 }}
      role="status"
      aria-live="polite"
      aria-label="Loading Paalala"
    >
      {/* soft stars */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-60" aria-hidden>
        {Array.from({ length: 28 }, (_, i) => (
          <circle key={i} cx={`${(i * 37) % 100}%`} cy={`${(i * 53) % 100}%`} r={(i % 3) * 0.6 + 0.6} fill="#C4B5FD" opacity={0.25 + (i % 4) * 0.15} />
        ))}
      </svg>

      <div className="relative h-32 w-32">
        {!reduce && (
          <>
            <span className="mic-ring" style={{ background: 'rgb(139 92 246 / 0.35)' }} />
            <span className="mic-ring" style={{ background: 'rgb(139 92 246 / 0.35)' }} />
          </>
        )}
        <motion.svg
          viewBox="0 0 128 128"
          className="relative z-10 h-32 w-32 drop-shadow-[0_0_40px_rgba(139,92,246,0.7)]"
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
      </div>

      <motion.h1
        className="mt-8 text-[34px] font-semibold tracking-tight text-white"
        initial={reduce ? false : { y: 10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.15 }}
      >
        Paalala
      </motion.h1>
      <motion.p className="mt-1 text-[16px] text-violet-200" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
        {APP.tagline}
      </motion.p>

      <div className="mt-10 h-1.5 w-48 overflow-hidden rounded-full bg-white/10" aria-hidden>
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-violet-400 to-fuchsia-300"
          initial={{ width: '0%' }}
          animate={{ width: '100%' }}
          transition={{ duration: reduce ? 0.2 : 1.1, ease: 'easeInOut' }}
        />
      </div>
      <p className="mt-3 text-[12px] text-violet-300/80">Inihahanda ang araw mo… · v{APP.version}</p>
    </motion.div>
  );
}
