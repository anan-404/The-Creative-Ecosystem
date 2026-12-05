'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, FileText, Plus, Search } from 'lucide-react';
import Dialog from './Dialog';
import { matchesEntry, activeModules, type Entry } from '@/lib/model';

interface Props { entries: Entry[]; onClose: () => void; onCapture: () => void; onEntry: (entry: Entry) => void }

export default function Palette({ entries, onClose, onCapture, onEntry }: Props) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const normalized = query.trim().toLowerCase();
  const pages = [
    { name: 'Overview', text: 'overview dashboard', path: '/' },
    ...activeModules.map(module => ({ name: module.name, text: [module.id, module.name, module.domain].join(' '), path: '/' + module.id })),
    { name: 'Settings', text: 'settings appearance backup export import', path: '/settings' },
  ];
  const commands = [
    { name: 'Quick capture', text: 'quick capture create new entry idea note', kind: 'Action', run: onCapture },
    ...pages.map(page => ({ ...page, kind: 'Navigate', run: () => { onClose(); router.push(page.path); } })),
  ].filter(command => command.text.toLowerCase().includes(normalized));
  const results = [
    ...commands,
    ...entries.filter(entry => matchesEntry(entry, query)).map(entry => ({ name: entry.title, kind: 'Entry', run: () => onEntry(entry) })),
  ];
  const selected = Math.min(active, Math.max(0, results.length - 1));
  useEffect(() => {
    list.current?.children[selected]?.scrollIntoView({ block: 'nearest' });
  }, [selected, query]);
  return <Dialog title="Search the ecosystem" eyebrow="COMMAND PALETTE" initialFocus="input" onClose={onClose}>
    <label className="search-field"><Search size={17} aria-hidden="true"/><input aria-label="Search commands and entries" role="combobox"
      aria-autocomplete="list" aria-expanded="true" aria-controls={id}
      aria-activedescendant={results.length ? id + '-' + selected : undefined}
      value={query} placeholder="Find an entry or a workspace…" onChange={event => { setQuery(event.target.value); setActive(0); }}
      onKeyDown={event => {
        if (!results.length) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          setActive((selected + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
        } else if (event.key === 'Enter') {
          event.preventDefault();
          results[selected].run();
        }
      }}/></label>
    <div className="palette-list" ref={list} id={id} role="listbox" aria-label="Search results">
      {results.map((item, index) => <button type="button" tabIndex={-1} role="option" id={id + '-' + index}
        aria-selected={index === selected} key={index} onMouseDown={event => event.preventDefault()} onClick={item.run}>
        {item.kind === 'Entry' ? <FileText size={15}/> : item.kind === 'Action' ? <Plus size={15}/> : <ArrowUpRight size={15}/>}
        <strong>{item.name}</strong><small>{item.kind}</small>
      </button>)}
    </div>
    {!results.length && <p className="muted">No entries or commands match this search.</p>}
    <p className="palette-hint">↑ ↓ to choose · Enter to open · Esc to close</p>
  </Dialog>;
}
