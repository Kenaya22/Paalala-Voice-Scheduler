import { useRef, useState } from 'react';
import { Camera, ImagePlus, Trash2, UserRound } from 'lucide-react';
import { initials } from '../auth/account';
import { photoToAvatar } from '../auth/image';

export function Avatar({ name, photo, size = 40, ring = false }: { name: string; photo?: string; size?: number; ring?: boolean }) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.38) };
  return photo ? (
    <img src={photo} alt={name} className={`shrink-0 rounded-full object-cover ${ring ? 'ring-[3px] ring-white/80 shadow-glow' : ''}`} style={style} />
  ) : (
    <span role="img" aria-label={name} className={`pill-active flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${ring ? 'ring-[3px] ring-white/80' : ''}`} style={style}>
      {name.trim() ? initials(name) : <UserRound size={Math.round(size * 0.5)} aria-hidden />}
    </span>
  );
}

/** Tap to take a selfie or choose a photo; shows a live preview. */
export function AvatarPicker({ name, photo, onChange, dark = false }: { name: string; photo?: string; onChange: (p: string | undefined) => void; dark?: boolean }) {
  const soft = dark ? 'btn !min-h-[38px] border border-white/30 bg-white/15 text-[13px] text-white hover:bg-white/25' : 'btn-soft !min-h-[38px] text-[13px]';
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const pick = async (f?: File) => {
    if (!f) return;
    setError('');
    try {
      onChange(await photoToAvatar(f));
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <div className="flex flex-col items-center gap-3">
      <button type="button" className="group relative rounded-full" onClick={() => gallery.current?.click()} aria-label={photo ? 'Change profile picture' : 'Add a profile picture'}>
        <Avatar name={name} photo={photo} size={104} ring />
        <span className="pill-active absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full text-white ring-4 ring-surface">
          <Camera size={17} aria-hidden />
        </span>
      </button>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className={soft} onClick={() => camera.current?.click()}>
          <Camera size={15} /> Selfie
        </button>
        <button type="button" className={soft} onClick={() => gallery.current?.click()}>
          <ImagePlus size={15} /> Gallery
        </button>
        {photo && (
          <button type="button" className={dark ? soft : 'btn-ghost !min-h-[38px] text-[13px] text-muted'} onClick={() => onChange(undefined)}>
            <Trash2 size={15} /> Remove
          </button>
        )}
      </div>
      {error && <p className={`text-[13px] ${dark ? 'text-white' : 'text-now'}`}>{error}</p>}
      <input ref={camera} type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ''))} />
      <input ref={gallery} type="file" accept="image/*" className="hidden" onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ''))} />
    </div>
  );
}
