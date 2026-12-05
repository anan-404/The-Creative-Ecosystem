'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { emptyWorkspace } from '@/lib/backup';
import { readWorkspace, savePreferences } from '@/lib/database';
import { defaultSettings, type Settings } from '@/lib/model';

const themeKey = 'ce_theme';

export type RunChange = (change: () => Promise<void>, message: string) => Promise<boolean>;

export function useWorkspace() {
  const [data, setData] = useState(emptyWorkspace);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingPreferences, setPendingPreferences] = useState<Partial<Settings> | null>(null);
  const [cachedTheme, setCachedTheme] = useState(defaultSettings.theme);
  const sequence = useRef(0);
  const saving = useRef(false);
  const channel = useRef<BroadcastChannel | null>(null);

  const refresh = useCallback(async () => {
    const ticket = ++sequence.current;
    const snapshot = await readWorkspace();
    if (ticket === sequence.current) {
      try { localStorage.setItem(themeKey, snapshot.settings.theme); } catch { /* The backup-backed preference still applies. */ }
      setData(snapshot);
      setReady(true);
    }
  }, []);

  const reload = useCallback(() => {
    refresh().catch(cause => setError(cause instanceof Error && cause.name === 'Error' ? cause.message :
      'Could not read IndexedDB. Allow site storage in this browser and try again.'));
  }, [refresh]);

  useEffect(() => {
    const cache = window.setTimeout(() => {
      try {
        const theme = localStorage.getItem(themeKey);
        if (theme === 'dark' || theme === 'light' || theme === 'system') setCachedTheme(theme);
      } catch { /* Use the default while IndexedDB opens. */ }
    }, 0);
    reload();
    window.addEventListener('focus', reload);
    if ('BroadcastChannel' in window) {
      channel.current = new BroadcastChannel('creative-ecosystem-updates');
      channel.current.onmessage = reload;
    }
    return () => {
      window.clearTimeout(cache);
      window.removeEventListener('focus', reload);
      channel.current?.close();
      channel.current = null;
    };
  }, [reload]);

  const run: RunChange = async (change, message) => {
    if (saving.current) return false;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      await change();
      await refresh();
      channel.current?.postMessage('changed');
      setNotice(message);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the change in this browser.');
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  async function updatePreferences(patch: Partial<Settings>) {
    if (saving.current) return false;
    setPendingPreferences(patch);
    try {
      return await run(() => savePreferences(patch), 'Preferences saved.');
    } finally {
      setPendingPreferences(null);
    }
  }

  return {
    ...data, settings: { ...data.settings, theme: ready ? data.settings.theme : cachedTheme, ...pendingPreferences }, updatePreferences,
    ready, busy, run, error, setError, notice, setNotice, reload,
  };
}

const subscribeAppearance = (callback: () => void) => {
  const queries = [matchMedia('(prefers-color-scheme: light)'), matchMedia('(prefers-reduced-motion: reduce)')];
  queries.forEach(query => query.addEventListener('change', callback));
  return () => queries.forEach(query => query.removeEventListener('change', callback));
};
const readAppearance = () => Number(matchMedia('(prefers-color-scheme: light)').matches) + 2 * Number(matchMedia('(prefers-reduced-motion: reduce)').matches);

export function useSystemAppearance() {
  const value = useSyncExternalStore(subscribeAppearance, readAppearance, () => 0);
  return { light: Boolean(value & 1), reduce: Boolean(value & 2) };
}
