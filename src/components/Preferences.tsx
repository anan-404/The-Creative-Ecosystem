'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Download, Upload } from 'lucide-react';
import { parseBackup } from '@/lib/backup';
import { exportWorkspace, resetWorkspace, restoreBackup } from '@/lib/database';
import type { Settings, Backup } from '@/lib/model';
import type { RunChange } from '@/hooks/use-workspace';
import Dialog from './Dialog';

type Props = {
  settings: Settings; ready: boolean; busy: boolean; error: string; run: RunChange;
  save: (patch: Partial<Settings>) => Promise<boolean>;
  onReplay: () => void; reportError: (message: string) => void; reportNotice: (message: string) => void;
};

export default function Preferences({ settings, ready, busy, error, run, save, reportError, reportNotice, onReplay }: Props) {
  const [pending, setPending] = useState<Backup | 'reset' | null>(null);
  const [reading, setReading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const exportUrl = useRef('');
  useEffect(() => () => { if (exportUrl.current) URL.revokeObjectURL(exportUrl.current); }, []);
  const disabled = busy || reading;

  async function download() {
    try {
      const backup = await exportWorkspace();
      if (exportUrl.current) URL.revokeObjectURL(exportUrl.current);
      exportUrl.current = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
      const anchor = document.createElement('a');
      anchor.href = exportUrl.current;
      anchor.download = 'creative-ecosystem-' + backup.exportedAt.slice(0, 10) + '.json';
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      reportNotice('Workspace backup exported.');
    } catch { reportError('Could not export the workspace. Check that this browser allows site storage.'); }
  }

  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setReading(true);
    reportError('');
    try {
      setPending(parseBackup(JSON.parse(await file.text())));
    } catch (cause) {
      reportError(cause instanceof SyntaxError ? 'Choose a valid JSON backup. Your workspace is unchanged.' : (cause as Error).message);
    } finally {
      setReading(false);
    }
  }

  async function confirm() {
    if (!pending) return;
    if (await run(pending === 'reset' ? resetWorkspace : () => restoreBackup(pending), pending === 'reset' ? 'Workspace reset.' : 'Backup restored.')) setPending(null);
  }

  return <section className="workspace-page">
    <p className="section-number">System / Preferences</p><h1>Settings<span>.</span></h1>
    <div className="settings-grid">
      <section><h2>Appearance</h2>
        <label>Theme<select disabled={!ready || disabled} value={settings.theme} onChange={event => void save({ theme: event.target.value as Settings['theme'] })}>
          <option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option>
        </select></label>
        <label className="check"><input type="checkbox" disabled={!ready || disabled} checked={settings.sidebarCollapsed} onChange={e => void save({ sidebarCollapsed: e.target.checked })}/>Collapse sidebar</label>
        <label className="check"><input type="checkbox" disabled={!ready || disabled} checked={settings.reduceMotion} onChange={e => void save({ reduceMotion: e.target.checked })}/>Reduce motion</label>
      </section>
      <section><h2>Welcome</h2><p className="muted">See the studio introduction again.</p><button className="outline-button" onClick={onReplay}>Replay Welcome Intro</button></section>
      <section id="data"><h2>Data ownership</h2><p className="muted">Entries, connections and preferences are stored in this browser. Clearing its site data can remove your workspace. Export a backup to keep a copy.</p>
        <button className="outline-button" disabled={disabled} onClick={download}><Download size={16}/> Export backup</button>
        <p className="muted">Import replaces all entries, connections and preferences after you confirm.</p>
        <button className="outline-button" disabled={disabled} onClick={() => fileInput.current?.click()}><Upload size={16}/> Import backup</button>
        <input hidden type="file" ref={fileInput} aria-label="Workspace backup file" accept=".json,application/json" onChange={selectFile}/>
        <button className="text-button danger" disabled={disabled} onClick={() => { reportError(''); setPending('reset'); }}>Reset local workspace</button>
      </section>
    </div>
    {pending && <Dialog title={pending === 'reset' ? 'Reset local workspace?' : 'Replace this workspace?'} eyebrow="Local data" onClose={() => setPending(null)} busy={busy} initialFocus="[data-cancel]">
      <p>{pending === 'reset' ? 'Permanently remove every entry, connection and preference from this browser?' :
        'Replace the current workspace with ' + pending.entries.length + ' entries and ' + pending.relationships.length + ' connections from this backup? Its preferences will also be restored.'}</p>
      {error && <p role="alert" className="alert">{error}</p>}
      <div className="dialog-actions"><button className="outline-button" disabled={busy} data-cancel onClick={() => setPending(null)}>Cancel</button>
        <button className="danger-button" disabled={busy} onClick={confirm}>{pending === 'reset' ? 'Confirm reset' : 'Replace workspace'}</button></div>
    </Dialog>}
  </section>;
}
