import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { getCloud, cloudEnabled } from './cloud';

export interface Profile {
  name: string;
  email: string;
  /** small square JPEG data URL */
  photo?: string;
  mode: 'local' | 'cloud';
  userId?: string;
}

interface LocalSecret {
  email: string;
  salt: string;
  hash: string;
}

interface AccountState {
  profile: Profile | null;
  signedIn: boolean;
  guest: boolean;
  local: LocalSecret | null;
  /** cloud sign-up waiting for the email link */
  pendingEmail: string | null;
  set: (p: Partial<AccountState>) => void;
}

export const useAccount = create<AccountState>()(
  persist(
    (set) => ({
      profile: null,
      signedIn: false,
      guest: false,
      local: null,
      pendingEmail: null,
      set: (p) => set(p)
    }),
    { name: 'paalala:account', version: 1, storage: createJSONStorage(() => localStorage), partialize: ({ set: _s, ...rest }) => rest }
  )
);

// ── password hashing for on-device accounts (PBKDF2-SHA256) ─────────────
const enc = new TextEncoder();
const toHex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const fromHex = (h: string) => new Uint8Array(h.match(/.{2}/g)!.map((x) => parseInt(x, 16)));

export async function hashPassword(password: string, saltHex?: string): Promise<{ salt: string; hash: string }> {
  const salt = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150_000, hash: 'SHA-256' }, key, 256);
  return { salt: toHex(salt.buffer as ArrayBuffer), hash: toHex(bits) };
}

export function validateSignUp(v: { name: string; email: string; password: string; confirm: string }): string | null {
  if (!v.name.trim()) return 'Ilagay ang pangalan mo.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) return 'Mukhang mali ang email.';
  if (v.password.length < 8) return 'Ang password ay dapat 8 characters o higit pa.';
  if (v.password !== v.confirm) return 'Hindi magkapareho ang password.';
  return null;
}

export function passwordStrength(p: string): 0 | 1 | 2 | 3 {
  let s = 0;
  if (p.length >= 8) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return Math.min(3, s) as 0 | 1 | 2 | 3;
}

/** Save the profile row (name + photo) in the cloud. */
async function saveCloudProfile(userId: string, name: string, photo?: string) {
  const sb = await getCloud();
  if (!sb) return;
  await sb.from('profiles').upsert({ id: userId, name, avatar: photo ?? null, updated_at: new Date().toISOString() });
}

export async function signUp(v: { name: string; email: string; password: string; photo?: string }): Promise<{ ok: boolean; message?: string; needsConfirm?: boolean }> {
  const email = v.email.trim().toLowerCase();
  const name = v.name.trim();
  const st = useAccount.getState();
  if (cloudEnabled()) {
    const sb = (await getCloud())!;
    const { data, error } = await sb.auth.signUp({ email, password: v.password, options: { data: { name } } });
    if (error) return { ok: false, message: error.message };
    if (!data.session) {
      // email confirmation is on: remember the profile until they log in
      st.set({ pendingEmail: email, profile: { name, email, photo: v.photo, mode: 'cloud', userId: data.user?.id } });
      return { ok: true, needsConfirm: true };
    }
    await saveCloudProfile(data.user!.id, name, v.photo);
    st.set({ profile: { name, email, photo: v.photo, mode: 'cloud', userId: data.user!.id }, signedIn: true, guest: false, pendingEmail: null });
    return { ok: true };
  }
  const { salt, hash } = await hashPassword(v.password);
  st.set({ local: { email, salt, hash }, profile: { name, email, photo: v.photo, mode: 'local' }, signedIn: true, guest: false });
  return { ok: true };
}

export async function logIn(emailRaw: string, password: string): Promise<{ ok: boolean; message?: string }> {
  const email = emailRaw.trim().toLowerCase();
  const st = useAccount.getState();
  if (cloudEnabled()) {
    const sb = (await getCloud())!;
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, message: error.message === 'Invalid login credentials' ? 'Mali ang email o password.' : error.message };
    const uid = data.user.id;
    const { data: prof } = await sb.from('profiles').select('name, avatar').eq('id', uid).maybeSingle();
    let name: string = (prof?.name as string | undefined) ?? (data.user.user_metadata?.name as string | undefined) ?? email.split("@")[0];
    let photo: string | undefined = (prof?.avatar as string | undefined) ?? undefined;
    // first login after confirming the email: save the profile picked at sign-up
    if (!prof && st.profile?.email === email) {
      name = st.profile.name;
      photo = st.profile.photo;
      await saveCloudProfile(uid, name, photo);
    }
    st.set({ profile: { name, email, photo, mode: 'cloud', userId: uid }, signedIn: true, guest: false, pendingEmail: null });
    return { ok: true };
  }
  if (!st.local || st.local.email !== email) return { ok: false, message: 'Walang account na ganyan sa device na ito.' };
  const { hash } = await hashPassword(password, st.local.salt);
  if (hash !== st.local.hash) return { ok: false, message: 'Mali ang email o password.' };
  st.set({ signedIn: true, guest: false });
  return { ok: true };
}

export async function resetPassword(email: string): Promise<string> {
  if (!cloudEnabled()) return 'Naka-save lang sa device na ito ang account, kaya hindi ito ma-reset sa email. Puwede mong burahin ang lahat sa Settings at gumawa ng bago.';
  const sb = (await getCloud())!;
  const { error } = await sb.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: location.origin + location.pathname });
  return error ? error.message : 'Pinadala na ang link sa email mo.';
}

export async function logOut() {
  const st = useAccount.getState();
  if (st.profile?.mode === 'cloud') {
    // save everything to the cloud first, then remove it from this device
    const { syncNow, resetCloudState } = await import('../cloud/sync');
    const { useData } = await import('../store/store');
    await syncNow();
    const sb = await getCloud();
    await sb?.auth.signOut();
    useData.getState().replaceAll({ items: [], expenses: [], budgets: [], deleted: [] });
    useData.getState().clearLogs();
    resetCloudState();
  }
  st.set({ signedIn: false, guest: false });
}

export async function updateProfile(patch: { name?: string; photo?: string | null }) {
  const st = useAccount.getState();
  if (!st.profile) return;
  const next: Profile = { ...st.profile, ...(patch.name !== undefined ? { name: patch.name } : {}), ...(patch.photo !== undefined ? { photo: patch.photo ?? undefined } : {}) };
  st.set({ profile: next });
  if (next.mode === 'cloud' && next.userId) await saveCloudProfile(next.userId, next.name, next.photo);
}

export async function changeLocalPassword(oldPw: string, newPw: string): Promise<string | null> {
  const st = useAccount.getState();
  if (!st.local) return 'Walang local na account.';
  const { hash } = await hashPassword(oldPw, st.local.salt);
  if (hash !== st.local.hash) return 'Mali ang kasalukuyang password.';
  if (newPw.length < 8) return 'Ang bagong password ay dapat 8 characters o higit pa.';
  const n = await hashPassword(newPw);
  st.set({ local: { ...st.local, ...n } });
  return null;
}

export async function changeCloudPassword(newPw: string): Promise<string | null> {
  if (newPw.length < 8) return 'Ang bagong password ay dapat 8 characters o higit pa.';
  const sb = await getCloud();
  if (!sb) return 'Walang cloud.';
  const { error } = await sb.auth.updateUser({ password: newPw });
  return error ? error.message : null;
}

export function continueAsGuest() {
  useAccount.getState().set({ guest: true, signedIn: false });
}

export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join('') || '?'
  );
}
