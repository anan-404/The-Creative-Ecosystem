'use client';

import { useState } from 'react';
import { ArrowUpRight, Unlink2 } from 'lucide-react';
import Dialog from './Dialog';
import { displayDate, isWebUrl, moduleById, relationshipTypes, type Entry, type Relationship } from '@/lib/model';
import { connectEntries, deleteConnection, deleteEntry } from '@/lib/database';
import type { RunChange } from '@/hooks/use-workspace';
import ReferenceImage from './ReferenceImage';

type Props = {
  entry: Entry; entries: Entry[]; relationships: Relationship[]; error: string; busy: boolean;
  run: RunChange; onClose: () => void; onEdit: () => void; onOpen: (entry: Entry) => void;
};

export default function EntryDetail({ entry, entries, relationships, error, busy, run, onClose, onEdit, onOpen }: Props) {
  const [type, setType] = useState<Relationship['type']>('relates-to');
  const [target, setTarget] = useState('');
  const [confirm, setConfirm] = useState<'entry' | Relationship | null>(null);
  const lookup = new Map(entries.map(item => [item.id, item]));
  const links = relationships.filter(link => link.targetEntryId === entry.id || link.sourceEntryId === entry.id);
  async function remove() {
    if (confirm === 'entry') {
      if (await run(() => deleteEntry(entry.id), 'Entry deleted.')) onClose();
    } else if (confirm && await run(() => deleteConnection(confirm.id), 'Connection removed.')) setConfirm(null);
  }

  return <Dialog title={entry.title} eyebrow={moduleById(entry.primaryModule).name + ' / ' + entry.type} onClose={onClose} busy={busy}>
    {confirm ? <div><h3>{confirm === 'entry' ? 'Delete this entry?' : 'Remove this connection?'}</h3>
      <p>{confirm === 'entry' ? 'The entry and its connections will be permanently removed from this browser.' : 'Both entries will stay in your workspace.'}</p>
      <div className="dialog-actions"><button className="outline-button" disabled={busy} onClick={() => setConfirm(null)}>Cancel</button>
        <button className="danger-button" disabled={busy} onClick={remove}>{confirm === 'entry' ? 'Confirm deletion' : 'Confirm removal'}</button></div>
    </div> : <>
      {entry.content && <p className="detail-content">{entry.content}</p>}
      {(entry.imageData || entry.imageUrl) && <ReferenceImage src={entry.imageData || entry.imageUrl} title={entry.title}/>}
      <dl className="detail-fields">{Object.entries(entry.metadata).filter(([, value]) => typeof value === 'string' && value).map(([key, value]) =>
        <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
      {entry.tags.length > 0 && <p className="tags">{entry.tags.map(tag => '#' + tag).join('  ')}</p>}
      {entry.associatedModules.length > 0 && <p className="muted">Also in {entry.associatedModules.map(id => moduleById(id).name).join(', ')}</p>}
      {entry.sourceUrl && isWebUrl(entry.sourceUrl) && <a className="text-link" href={entry.sourceUrl} target="_blank" rel="noreferrer">Open source <ArrowUpRight size={14}/></a>}
      <p className="meta">Created {displayDate(entry.createdAt)} · Updated {displayDate(entry.updatedAt)}</p>
      <div className="detail-actions"><button className="outline-button" onClick={onEdit}>Edit entry</button><button className="text-button danger" onClick={() => setConfirm('entry')}>Delete entry</button></div>
      <section className="relations"><h3>Connections and backlinks</h3>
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
    </>}
    {error && <p className="alert" role="alert">{error}</p>}
  </Dialog>;
}
