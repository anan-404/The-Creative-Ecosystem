import Link from 'next/link';
import { ArrowUpRight, Plus } from 'lucide-react';
import { activeModuleId, activeModules, displayDate, inModule, moduleById, type Entry } from '@/lib/model';
import ReferenceImage from './ReferenceImage';

type Props = { entries: Entry[]; ready: boolean; onCapture: (file?: File) => void; onEntry: (entry: Entry) => void };
export default function Dashboard({ entries, ready, onCapture, onEntry }: Props) {
  return <section className="studio-desk">
    <p className="section-number">Workspace / Overview</p>
    <h1>Studio desk<span>.</span></h1>
    <button className="quick-bar" onClick={() => onCapture()} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); const file = Array.from(event.dataTransfer.files).find(item => item.type.startsWith('image/')); if (file && ready) onCapture(file); }} disabled={!ready}><Plus aria-hidden="true" size={20}/> Paste a link, drop an image, or jot down an observation... <ArrowUpRight aria-hidden="true" size={17}/></button>
    <nav className="domain-strip" aria-label="Domains">{activeModules.map(module => {
      const count = entries.filter(entry => inModule(entry, module.id)).length;
      return <Link href={'/' + module.id} key={module.id}><strong>{module.name}</strong><span>{ready ? `${count} ${count === 1 ? 'entry' : 'entries'}` : 'Loading'} <ArrowUpRight aria-hidden="true" size={14}/></span></Link>;
    })}</nav>
    <div className="section-title"><h2>Recently modified<span>.</span></h2></div>
    {entries.length ? <div className="desk-grid">{entries.slice(0, 12).map(entry => <button className="desk-card" key={entry.id} onClick={() => onEntry(entry)}>
      {(entry.imageData || entry.imageUrl) && <ReferenceImage src={entry.imageData || entry.imageUrl} title={entry.title}/>}
      <div className="desk-card-copy"><div className="desk-card-meta"><small>{moduleById(activeModuleId(entry.primaryModule)).name}</small><time dateTime={entry.updatedAt}>{displayDate(entry.updatedAt)}</time></div><h3>{entry.title}</h3>{entry.content && <p>{entry.content}</p>}</div></button>)}</div> : <div className="empty"><h3>{ready ? 'A little space to begin.' : 'Opening your workspace…'}</h3>{ready && <><p>Capture your first reference or thought.</p><button className="text-button" onClick={() => onCapture()}>Start capturing <ArrowUpRight aria-hidden="true" size={14}/></button></>}</div>}
  </section>;
}
