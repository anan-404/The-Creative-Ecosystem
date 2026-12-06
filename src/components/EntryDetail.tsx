'use client';

import { useId, useRef, useState } from 'react';
import { ArrowUpRight, CalendarDays, Image as ImageIcon, Link2, Pencil, Unlink2 } from 'lucide-react';
import Dialog from './Dialog';
import { displayDate, isWebUrl, moduleById, relationshipTypes, visualFrames, type Entry, type Relationship } from '@/lib/model';
import { connectEntries, deleteConnection, deleteEntry } from '@/lib/database';
import type { RunChange } from '@/hooks/use-workspace';
import ReferenceImage from './ReferenceImage';
import './visual-overview.css';

type Props = {
  entry: Entry; entries: Entry[]; relationships: Relationship[]; error: string; busy: boolean;
  run: RunChange; onClose: () => void; onEdit: () => void; onOpen: (entry: Entry) => void;
};

export default function EntryDetail({ entry, entries, relationships, error, busy, run, onClose, onEdit, onOpen }: Props) {
  const [type, setType] = useState<Relationship['type']>('relates-to');
  const [target, setTarget] = useState('');
  const [confirm, setConfirm] = useState<'entry' | Relationship | null>(null);
  const frames = visualFrames(entry);
  const [frame, setFrame] = useState(0);
  const [board, setBoard] = useState(false);
  const currentFrame = Math.min(frame, Math.max(0, frames.length - 1));
  const visual = frames.length > 0;
  const visualId = useId();
  const mediaRef = useRef<HTMLElement>(null);
  const connectionsRef = useRef<HTMLElement>(null);
  const jumpTo = (section: HTMLElement | null) => {
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: 'nearest' });
  };
  const lookup = new Map(entries.map(item => [item.id, item]));
  const links = relationships.filter(link => link.targetEntryId === entry.id || link.sourceEntryId === entry.id);
  async function remove() {
    if (confirm === 'entry') {
      if (await run(() => deleteEntry(entry.id), 'Entry deleted.')) onClose();
    } else if (confirm && await run(() => deleteConnection(confirm.id), 'Connection removed.')) setConfirm(null);
  }

  return <Dialog title={entry.title} eyebrow={moduleById(entry.primaryModule).name + ' / ' + entry.type} onClose={onClose} busy={busy} className={visual ? 'visual-overview' : ''}>
    {confirm ? <div className="visual-confirm"><h3>{confirm === 'entry' ? 'Delete this entry?' : 'Remove this connection?'}</h3>
      <p>{confirm === 'entry' ? 'The entry and its connections will be permanently removed from this browser.' : 'Both entries will stay in your workspace.'}</p>
      <div className="dialog-actions"><button className="outline-button" disabled={busy} onClick={() => setConfirm(null)}>Cancel</button>
        <button className="danger-button" disabled={busy} onClick={remove}>{confirm === 'entry' ? 'Confirm deletion' : 'Confirm removal'}</button></div>
    </div> : <>
      {visual && <div className="visual-dock">
        <div role="group" aria-label="Jump to section" className="visual-dock-group">
          <button type="button" onClick={() => { setBoard(false); jumpTo(mediaRef.current); }}><ImageIcon size={15} aria-hidden="true"/> Visual</button>
          {frames.length > 1 && <button type="button" aria-pressed={board} onClick={() => { setBoard(!board); jumpTo(mediaRef.current); }}>Storyboard <span className="visual-count">{frames.length}</span></button>}
          <button type="button" onClick={() => jumpTo(connectionsRef.current)}><Link2 size={15} aria-hidden="true"/> Connections <span className="visual-count">{links.length}</span></button>
        </div>
        <div className="visual-dock-group">
          <button type="button" onClick={() => setConfirm('entry')}>Delete entry</button></div>
      </div>}
      {visual && <ol className="visual-timeline" aria-label="Entry timeline">
        <li><CalendarDays size={15} aria-hidden="true"/><div><span>Created</span><time dateTime={entry.createdAt}>{displayDate(entry.createdAt)}</time></div></li>
        <li><CalendarDays size={15} aria-hidden="true"/><div><span>Last updated</span><time dateTime={entry.updatedAt}>{displayDate(entry.updatedAt)}</time></div></li>
      </ol>}
      <div className={visual ? 'visual-grid' : undefined}>
        {visual && <section ref={mediaRef} tabIndex={-1} className="visual-stage" aria-labelledby={visualId}>
          <h3 id={visualId} className="section-number">Reference visual</h3>
          {!board && <ReferenceImage src={frames[currentFrame]} title={frames.length > 1 ? entry.title + ', frame ' + (currentFrame + 1) : entry.title}/>}
          {frames.length > 1 && <>
            {!board && <div className="storyboard-position"><span aria-live="polite">Frame {currentFrame + 1} of {frames.length}</span>
              <div><button className="outline-button" type="button" disabled={currentFrame === 0} onClick={() => setFrame(currentFrame - 1)}>Previous</button>
                <button className="outline-button" type="button" disabled={currentFrame === frames.length - 1} onClick={() => setFrame(currentFrame + 1)}>Next</button></div>
            </div>}
            <ol className={board ? 'storyboard-board' : 'storyboard-strip'} aria-label="Storyboard frames">{frames.map((src, index) => <li key={index}>
              <button type="button" aria-label={'View frame ' + (index + 1)} aria-current={!board && currentFrame === index ? 'true' : undefined} onClick={() => { setFrame(index); if (board) jumpTo(mediaRef.current); setBoard(false); }}>
                <ReferenceImage src={src} title={'Frame ' + (index + 1)}/><span>{String(index + 1).padStart(2, '0')}</span>
              </button>
            </li>)}</ol>
          </>}
          <button type="button" className="visual-stage-tool" onClick={onEdit}><Pencil size={14} aria-hidden="true"/> Edit entry</button>
        </section>}
        <div className={visual ? 'visual-inspector' : undefined}>
      {visual && <h3 className="section-number">Entry details</h3>}
      {entry.content && <p className="detail-content">{entry.content}</p>}
      <dl className="detail-fields">{Object.entries(entry.metadata).filter(([, value]) => typeof value === 'string' && value).map(([key, value]) =>
        <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
      {entry.tags.length > 0 && <p className="tags">{entry.tags.map(tag => '#' + tag).join('  ')}</p>}
      {entry.associatedModules.length > 0 && <p className="muted">Also in {entry.associatedModules.map(id => moduleById(id).name).join(', ')}</p>}
      {entry.sourceUrl && isWebUrl(entry.sourceUrl) && <a className="text-link" href={entry.sourceUrl} target="_blank" rel="noreferrer">Open source <ArrowUpRight size={14}/></a>}
      {!visual && <>
      <p className="meta">Created {displayDate(entry.createdAt)} · Updated {displayDate(entry.updatedAt)}</p>
      <div className="detail-actions"><button className="outline-button" onClick={onEdit}>Edit entry</button><button className="text-button danger" onClick={() => setConfirm('entry')}>Delete entry</button></div>
      </>}
      <section ref={connectionsRef} tabIndex={visual ? -1 : undefined} className="relations"><h3>Connections and backlinks</h3>
        {!links.length && <p className="muted">This entry has no connections yet.</p>}
        {links.map(link => {
          const outgoing = link.sourceEntryId === entry.id;
          const other = lookup.get(outgoing ? link.targetEntryId : link.sourceEntryId);
          return other && <div className="relation" key={link.id}>
            <button onClick={() => onOpen(other)}>{outgoing ? 'Outgoing' : 'Backlink'} · {link.type} · <strong>{other.title}</strong></button>
            <button aria-label={'Remove connection to ' + other.title} onClick={() => setConfirm(link)}><Unlink2 size={15}/></button>
          </div>;
        })}
        {entries.length > 1 && <form onSubmit={async event => {
          event.preventDefault();
          if (await run(() => connectEntries(entry.id, target, type), 'Connection added.')) setTarget('');
        }}>
          <div className="form-grid"><label>Relationship<select value={type} onChange={e => setType(e.target.value as Relationship['type'])}>{relationshipTypes.map(item => <option key={item}>{item}</option>)}</select></label>
            <label>Connect to<select value={target} required onChange={e => setTarget(e.target.value)}><option value="">Choose an entry</option>
              {entries.filter(item => item.id !== entry.id).map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label></div>
          <button className="outline-button" disabled={!target || busy}>Add connection</button>
        </form>}
      </section>
        </div>
      </div>
    </>}
    {error && <p className="alert" role="alert">{error}</p>}
  </Dialog>;
}
