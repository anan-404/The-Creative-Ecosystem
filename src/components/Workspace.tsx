'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { Check, X } from 'lucide-react';
import { freshEntry, isWebUrl, moduleById, type Entry, type EntryType, type PageId, type ModuleId } from '@/lib/model';
import { transferredImage } from '@/lib/reference-image';
import { useWorkspace, useSystemAppearance } from '@/hooks/use-workspace';
import Collection from './Collection';
import Dashboard from './Dashboard';
import DirectionStudio from './DirectionStudio';
import EntryDetail from './EntryDetail';
import EntryEditor from './EntryEditor';
import Navigation from './Navigation';
import Palette from './Palette';
import Preferences from './Preferences';

type Panel = { kind: 'palette' } | { kind: 'detail'; id: string } | { kind: 'editor'; entry: Entry; editing: boolean; initialImage?: File };
const welcomeKey = 'ce_welcome_seen';
let welcomeSeen = false;

function Welcome({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement;
    dialog.showModal();
    const timer = window.setTimeout(onClose, 2800);
    return () => {
      window.clearTimeout(timer);
      dialog.close();
      if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected) opener.focus();
      else document.querySelector<HTMLElement>('[data-main]')?.focus();
    };
  }, [onClose]);
  return <dialog ref={ref} className="welcome-overlay" aria-label="Welcome to The Creative Ecosystem" onClick={onClose}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="welcome-inner">
      <p className="section-number">The Creative Ecosystem</p>
      <div className="welcome-body"><h1>The pursuit <br/><em>of creation.</em></h1><div className="hero-art" aria-hidden="true"><i/><i/><i/><b>✳</b></div></div>
      <button type="button">Enter Studio →</button>
    </div>
  </dialog>;
}

export default function Workspace({ page }: { page: PageId }) {
  const storage = useWorkspace();
  const { settings, entries, relationships, ready, busy, error, notice, setError, setNotice, run } = storage;
  const [panel, setPanel] = useState<Panel | null>(null);
  const [welcome, setWelcome] = useState(false);
  const system = useSystemAppearance();
  const theme = settings.theme === 'system' ? (system.light ? 'light' : 'dark') : settings.theme;
  const reduced = settings.reduceMotion || system.reduce;
  const current: ModuleId = page === 'direction-studio' ? 'taste-archive' : page === 'dashboard' || page === 'settings' ? 'cortex' : page;
  const openPanel = useCallback((next: Panel | null) => { setError(''); setPanel(next); }, [setError]);

  useEffect(() => {
    if (welcomeSeen) return;
    try { if (localStorage.getItem(welcomeKey) === 'true') return; } catch { /* Storage can be disabled. */ }
    const timer = window.setTimeout(() => setWelcome(true), 0);
    return () => window.clearTimeout(timer);
  }, []);
  const dismissWelcome = useCallback(() => {
    welcomeSeen = true;
    try { localStorage.setItem(welcomeKey, 'true'); } catch { /* Remember for this session. */ }
    setWelcome(false);
  }, []);
  function replayWelcome() {
    try { localStorage.removeItem(welcomeKey); } catch { /* Replay still works. */ }
    setWelcome(true);
  }

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (!document.querySelector('dialog[open]')) openPanel({ kind: 'palette' });
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [openPanel]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(''), 4500);
    return () => window.clearTimeout(timeout);
  }, [notice, setNotice]);

  const view = (entry: Entry) => openPanel({ kind: 'detail', id: entry.id });
  const create = (quick: boolean, initialImage?: File, type?: EntryType) => {
    if (!ready) { setError('The workspace is still opening. Allow browser storage to create entries.'); return; }
    openPanel({ kind: 'editor', entry: freshEntry(current, quick, type), editing: false, initialImage });
  };
  useEffect(() => {
    if (page !== 'dashboard' || panel || welcome || !ready) return;
    const paste = (event: ClipboardEvent) => {
      if (document.querySelector('dialog[open]') || (event.target instanceof HTMLElement && event.target.closest('input, textarea, [contenteditable=true]'))) return;
      const image = transferredImage(event.clipboardData);
      const link = event.clipboardData?.getData('text/plain').trim();
      const sourceUrl = link && isWebUrl(link) ? link : undefined;
      if (!image && !sourceUrl) return;
      event.preventDefault();
      const entry = { ...freshEntry('cortex', true), sourceUrl };
      openPanel({ kind: 'editor', entry, editing: false, initialImage: image });
    };
    window.addEventListener('paste', paste); return () => window.removeEventListener('paste', paste);
  }, [page, panel, welcome, ready, openPanel]);
  const close = () => openPanel(null);
  const selected = panel?.kind === 'detail' ? entries.find(entry => entry.id === panel.id) : undefined;

  return <MotionConfig reducedMotion={reduced ? 'always' : 'user'} transition={{ duration: reduced ? 0 : 0.18 }}>
    <div className={'app' + (settings.sidebarCollapsed ? ' collapsed' : '')} data-theme={theme} data-motion={reduced ? 'reduced' : 'full'}>
      <a className="skip-link" href="#workspace">Skip to workspace</a>
      <Navigation page={page} collapsed={settings.sidebarCollapsed} busy={busy || !ready} canCapture={ready}
        onCollapse={() => void storage.updatePreferences({ sidebarCollapsed: !settings.sidebarCollapsed })}
        onCapture={() => create(true)} onSearch={() => openPanel({ kind: 'palette' })}/>
      <div className="main-column">
        <motion.main className="content" data-main id="workspace" tabIndex={-1} initial={{ opacity: reduced ? 1 : 0.96 }} animate={{ opacity: 1 }} key={page}>
          {error && !panel && <div className="alert" role="alert">{error}
            {!ready && <button onClick={storage.reload}>Retry</button>}<button aria-label="Dismiss error" onClick={() => setError('')}><X size={14}/></button></div>}
          {page === 'dashboard' ? <Dashboard entries={entries} ready={ready} onCapture={file => create(true, file)} onEntry={view}/> :
            page === 'direction-studio' ? <DirectionStudio entries={entries} ready={ready} busy={busy} run={run} onEntry={view} onCapture={() => create(false)}/> :
            page === 'settings' ? <Preferences settings={settings} save={storage.updatePreferences} ready={ready} busy={busy} run={run} error={error} reportError={setError} reportNotice={setNotice} onReplay={replayWelcome}/> :
            <Collection key={page} module={moduleById(page)} {...storage} onNew={() => create(false)} onExperiment={() => create(false, undefined, 'experiment')} onEntry={view}/>}
        </motion.main>
        <footer><span>The Creative Ecosystem</span><span>Local workspace</span></footer>
      </div>
      {welcome && <Welcome onClose={dismissWelcome}/>}
      {notice && <div className="toast" role="status"><Check size={15}/>{notice}<button aria-label="Dismiss notice" onClick={() => setNotice('')}><X size={14}/></button></div>}
      {panel?.kind === 'palette' && <Palette entries={entries} onClose={close} onCapture={() => create(true)} onEntry={view}/>}
      {panel?.kind === 'editor' && <EntryEditor key={panel.entry.id} original={panel.entry} editing={panel.editing}
        entries={entries} busy={busy} error={error} run={run} onClose={close} initialImage={panel.initialImage}/>}
      {selected && <EntryDetail key={selected.id} entry={selected} entries={entries} relationships={relationships} error={error} busy={busy} run={run}
        onClose={close} onOpen={view} onEdit={() => openPanel({ kind: 'editor', entry: selected, editing: true })}/>}
    </div>
  </MotionConfig>;
}
