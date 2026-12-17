import { createClient } from '@supabase/supabase-js';

const LOCAL_SUPA_KEY = 'klb_supabase_runtime_config';

export function getRuntimeSupabaseConfig() {
  try {
    const raw = localStorage.getItem(LOCAL_SUPA_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setRuntimeSupabaseConfig(url, anonKey) {
  if (url && anonKey) {
    localStorage.setItem(LOCAL_SUPA_KEY, JSON.stringify({ url: url.trim(), anonKey: anonKey.trim() }));
  } else {
    localStorage.removeItem(LOCAL_SUPA_KEY);
  }
}

let cachedClient = null;
let cachedKey = '';

export async function getSupabaseClient() {
  const runtime = getRuntimeSupabaseConfig();
  let url = runtime?.url || '';
  let anonKey = runtime?.anonKey || '';

  if (!url || !anonKey) {
    try {
      const res = await fetch('/api/config');
      const cfg = await res.json();
      if (cfg.supabaseEnabled) {
        url = cfg.supabaseUrl;
        anonKey = cfg.supabaseAnonKey;
      }
    } catch {
      // Ignore config fetch failure
    }
  }

  if (!url || !anonKey) return null;

  const key = `${url}::${anonKey}`;
  if (cachedClient && cachedKey === key) return cachedClient;

  cachedClient = createClient(url, anonKey);
  cachedKey = key;
  return cachedClient;
}

export async function subscribeToRealtimeChanges(onUpdate) {
  const client = await getSupabaseClient();
  if (!client) return () => {};

  const channel = client
    .channel('arogyaconnect-realtime')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'camps' }, onUpdate)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'registrations' }, onUpdate)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, onUpdate)
    .subscribe();

  return () => {
    client.removeChannel(channel);
  };
}
