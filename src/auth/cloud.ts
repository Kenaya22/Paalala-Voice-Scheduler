import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Cloud (Supabase) settings. They come from build-time env vars
 * (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) or are entered once in
 * Settings → Cloud and kept on this device. The anon key is a public key;
 * row-level security in docs/supabase.sql keeps each person's data private.
 */
export interface CloudConfig {
  url: string;
  anonKey: string;
}

const KEY = 'paalala:cloud';

export function cloudConfig(): CloudConfig | null {
  const env = import.meta.env as Record<string, string | undefined>;
  if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY) return { url: env.VITE_SUPABASE_URL, anonKey: env.VITE_SUPABASE_ANON_KEY };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const c = JSON.parse(raw) as CloudConfig;
      if (c.url && c.anonKey) return c;
    }
  } catch {
    /* storage blocked */
  }
  return null;
}

export function saveCloudConfig(c: CloudConfig | null) {
  try {
    if (c) localStorage.setItem(KEY, JSON.stringify({ url: c.url.trim(), anonKey: c.anonKey.trim() }));
    else localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  client = null;
}

let client: SupabaseClient | null = null;

/** The Supabase client, loaded only when cloud is configured. */
export async function getCloud(): Promise<SupabaseClient | null> {
  const cfg = cloudConfig();
  if (!cfg) return null;
  if (client) return client;
  const { createClient } = await import('@supabase/supabase-js');
  client = createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, storageKey: 'paalala:auth' } });
  return client;
}

export const cloudEnabled = () => !!cloudConfig();
