import { useState } from 'react';
import { Cloud, KeyRound, LogIn, LogOut, Save, Smartphone, UserRound } from 'lucide-react';
import { changeCloudPassword, changeLocalPassword, logOut, updateProfile, useAccount } from '../auth/account';
import { cloudConfig, cloudEnabled, saveCloudConfig } from '../auth/cloud';
import { useData } from '../store/store';
import { useUI } from '../store/ui';
import { Avatar, AvatarPicker } from '../components/Avatar';

export function Account() {
  const profile = useAccount((s) => s.profile);
  const signedIn = useAccount((s) => s.signedIn);
  const setAcc = useAccount((s) => s.set);
  const ui = useUI();
  const [name, setName] = useState(profile?.name ?? '');
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const cfg = cloudConfig();
  const [url, setUrl] = useState(cfg?.url ?? '');
  const [key, setKey] = useState(cfg?.anonKey ?? '');

  if (!profile || !signedIn) {
    return (
      <div className="space-y-4">
        <h1 className="text-[28px] font-semibold">Account</h1>
        <div className="card flex flex-col items-center gap-3 p-6 text-center">
          <Avatar name="?" size={72} />
          <p className="text-[17px] font-medium">Wala kang naka-log in na account</p>
          <p className="text-muted">Gumawa ng account para may profile picture ka at ma-lock ang app. Hindi mawawala ang mga naka-save mo.</p>
          <button className="btn-primary" onClick={() => setAcc({ guest: false })}>
            <LogIn size={17} /> Log in / Sign up
          </button>
        </div>
        <CloudCard url={url} setUrl={setUrl} k={key} setK={setKey} />
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-6">
      <section className="hero flex flex-col items-center gap-3 rounded-sheet px-5 py-7 text-center text-white">
        <div>
          <AvatarPicker
            dark
            name={profile.name}
            photo={profile.photo}
            onChange={async (p) => {
              await updateProfile({ photo: p ?? null });
              ui.showToast(p ? 'Updated your picture.' : 'Removed your picture.');
            }}
          />
        </div>
        <div>
          <h1 className="text-[26px] font-semibold">{profile.name}</h1>
          <p className="text-violet-100">{profile.email}</p>
        </div>
        <span className="chip !border-white/30 !bg-white/15 text-white">
          {profile.mode === 'cloud' ? <Cloud size={14} aria-hidden /> : <Smartphone size={14} aria-hidden />}
          {profile.mode === 'cloud' ? 'Cloud account' : 'Account on this device'}
        </span>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="flex items-center gap-2 text-[17px] font-medium">
          <UserRound size={18} className="text-primary" aria-hidden /> Profile
        </h2>
        <div>
          <label className="label" htmlFor="ac-name">Pangalan</label>
          <div className="flex gap-2">
            <input id="ac-name" className="field" value={name} onChange={(e) => setName(e.target.value)} />
            <button
              className="btn-primary"
              disabled={!name.trim() || name.trim() === profile.name}
              onClick={async () => {
                await updateProfile({ name: name.trim() });
                useData.getState().updateSettings({ name: name.trim().split(' ')[0] });
                ui.showToast('Saved.');
              }}
            >
              <Save size={16} /> Save
            </button>
          </div>
        </div>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="flex items-center gap-2 text-[17px] font-medium">
          <KeyRound size={18} className="text-primary" aria-hidden /> Password
        </h2>
        {profile.mode === 'local' && (
          <input aria-label="Current password" type="password" className="field" placeholder="Current password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} autoComplete="current-password" />
        )}
        <input aria-label="New password" type="password" className="field" placeholder="New password (8+ characters)" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="new-password" />
        <button
          className="btn-soft"
          disabled={!newPw}
          onClick={async () => {
            const err = profile.mode === 'local' ? await changeLocalPassword(oldPw, newPw) : await changeCloudPassword(newPw);
            setPwMsg(err ?? 'Napalitan na ang password.');
            if (!err) {
              setOldPw('');
              setNewPw('');
            }
          }}
        >
          Change password
        </button>
        {pwMsg && <p className="text-[14px] text-muted" role="status">{pwMsg}</p>}
      </section>

      {profile.mode === 'local' && <CloudCard url={url} setUrl={setUrl} k={key} setK={setKey} />}

      <button
        className="btn-danger w-full"
        onClick={() =>
          ui.set({
            confirm: {
              text: 'Mag-log out? Kakailanganin ang password mo para makabalik.',
              onYes: async () => {
                await logOut();
                ui.set({ tab: 'home' });
              }
            }
          })
        }
      >
        <LogOut size={17} /> Log out
      </button>
    </div>
  );
}

function CloudCard({ url, setUrl, k, setK }: { url: string; setUrl: (v: string) => void; k: string; setK: (v: string) => void }) {
  const ui = useUI();
  const on = cloudEnabled();
  return (
    <section className="card space-y-3 p-4">
      <h2 className="flex items-center gap-2 text-[17px] font-medium">
        <Cloud size={18} className="text-primary" aria-hidden /> Cloud (sync &amp; family)
      </h2>
      <p className="text-[14px] text-muted">
        {on
          ? 'Cloud is on. New accounts sync across devices and can share a family list.'
          : 'Para mag-sync sa ibang device at mag-share sa pamilya, ikonekta ang libreng Supabase project. Steps are in docs/CLOUD_SETUP.md.'}
      </p>
      <input aria-label="Supabase URL" className="field" placeholder="https://xxxx.supabase.co" value={url} onChange={(e) => setUrl(e.target.value)} />
      <input aria-label="Supabase anon key" className="field" placeholder="anon public key" value={k} onChange={(e) => setK(e.target.value)} />
      <div className="flex gap-2">
        <button
          className="btn-primary"
          disabled={!/^https:\/\/.+/.test(url.trim()) || k.trim().length < 20}
          onClick={() => {
            saveCloudConfig({ url, anonKey: k });
            ui.showToast('Cloud connected. Log in or sign up with a cloud account.');
          }}
        >
          Connect
        </button>
        {on && (
          <button
            className="btn-ghost text-muted"
            onClick={() => {
              saveCloudConfig(null);
              setUrl('');
              setK('');
              ui.showToast('Cloud disconnected on this device.');
            }}
          >
            Disconnect
          </button>
        )}
      </div>
    </section>
  );
}
