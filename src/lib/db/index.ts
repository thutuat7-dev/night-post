import 'server-only';
import { LocalFileStore } from './localStore';
import { SupabaseStore } from './supabaseStore';
import type { NightPostStore } from './types';

let cachedStore: NightPostStore | null = null;
let cachedSupabase: SupabaseStore | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY &&
      !process.env.NIGHT_POST_FORCE_LOCAL
  );
}

export function getStore(): NightPostStore {
  if (isSupabaseConfigured()) {
    if (!cachedSupabase) {
      cachedSupabase = new SupabaseStore(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      );
    }
    return cachedSupabase;
  }
  if (!cachedStore) {
    cachedStore = new LocalFileStore();
  }
  return cachedStore;
}

export function getSupabaseStoreIfEnabled(): SupabaseStore | null {
  if (!isSupabaseConfigured()) return null;
  getStore();
  return cachedSupabase;
}

export type { NightPostStore } from './types';
