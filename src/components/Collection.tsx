'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, Plus, Search } from 'lucide-react';
import { displayDate, entryType, inModule, matchesEntry, tasteCategories, tasteCategory, types, type Module, type Snapshot, type Entry } from '@/lib/model';
import { entrySummary, templates } from '@/lib/templates';
import { ModuleIcon } from './Navigation';
import ReferenceImage from './ReferenceImage';

type Props = Snapshot & { module: Module; ready: boolean; onNew: () => void; onExperiment: () => void; onEntry: (entry: Entry) => void };

export default function Collection({ module, entries, ready, onNew, onExperiment, onEntry }: Props) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const records = entries.filter(entry => inModule(entry, module.id));
  const gallery = module.id === 'taste-archive';
  const values = gallery ? tasteCategories : [...new Set([...types, ...templates[module.id].flatMap(field => field.choices || []),
    ...records.flatMap(entry => [entry.metadata.Category, entry.metadata.Status]).filter(Boolean)])];
  const visible = records.filter(entry => matchesEntry(entry, query) && (!filter || (gallery
    ? tasteCategory(entry) === filter
    : [entryType(entry), entry.metadata.Category, entry.metadata.Status].includes(filter))));
  return <section className="workspace-page room-page">
    <p className="section-number">{module.domain}</p>
    <div className="workspace-heading"><div><h1>{module.name}<span>.</span></h1><p className="intro">{module.description}</p></div><ModuleIcon id={module.id} size={76}/></div>
    {gallery && <Link className="direction-feature archive-direction" href="/direction-studio"><div><p className="section-number">Next / Put references to work</p><h2>Compare in Direction Studio</h2></div><span>Open studio <b aria-hidden="true">→</b></span></Link>}
    <section className="room-bench" aria-labelledby="room-collection">
    <div className="list-heading"><h2 id="room-collection">{module.collection}</h2><div className="collection-actions">
      {module.id === 'strategist-os' && <button className="outline-button" disabled={!ready} onClick={onExperiment}>New experiment</button>}
      <button className="capture-button" disabled={!ready} onClick={onNew}><Plus size={16}/>{module.action}</button>
    </div></div>
    <div className="filters">
      <label className="search-field"><Search size={16}/><input aria-label="Search entries" placeholder="Search entries, tags and categories…" value={query} onChange={e => setQuery(e.target.value)}/></label>
      <label><span className="sr-only">Filter entries</span><select value={filter} onChange={e => setFilter(e.target.value)}><option value="">All entries</option>{values.map(value => <option key={value} value={value}>{value === 'experiment' ? 'Experiment' : value}</option>)}</select></label>
    </div>
    {!ready ? <p className="muted">Opening your workspace…</p> : !visible.length ? <div className="empty">
      <h3>{query || filter ? 'No matching entries.' : 'A little space to begin.'}</h3><p>{query || filter ? 'Try another search or filter.' : 'Your saved work will appear here.'}</p>
      {query || filter ? <button className="text-button" onClick={() => { setQuery(''); setFilter(''); }}>Clear filters</button>
        : <button className="text-button" onClick={onNew}>Create your first entry <ArrowUpRight size={14}/></button>}
    </div> : <><p className="meta">{visible.length} {visible.length === 1 ? 'entry' : 'entries'} · Last modified first</p>
      <div className={gallery ? 'reference-grid' : 'entry-list'}>{visible.map(entry => <button key={entry.id} className={gallery ? 'reference-card' : 'entry-row'} onClick={() => onEntry(entry)}>
        {gallery && <ReferenceImage src={entry.imageData || entry.imageUrl} title={entry.title}/>}
        <small className="entry-type">{gallery ? tasteCategory(entry) : entryType(entry) === 'experiment' ? 'Experiment' : entry.metadata.Category || entry.type}</small><span className="entry-text"><strong>{entry.title}</strong><small>{entrySummary(entry) || entry.content}</small></span>
        <span className="entry-date">{displayDate(entry.updatedAt)} <ArrowUpRight size={14}/></span>
      </button>)}</div></>}
    </section>
    {module.id === 'cortex' && <Link className="text-link backup-link" href="/settings#data">Export or restore the workspace <ArrowUpRight size={14}/></Link>}
  </section>;
}
