'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowRight, BookOpen, Maximize2, Plus, Scan, SplitSquareHorizontal } from 'lucide-react';
import { freshEntry, inModule, type Entry } from '@/lib/model';
import { saveDirectionBoard } from '@/lib/database';
import type { RunChange } from '@/hooks/use-workspace';
import Dialog from './Dialog';
import ReferenceImage from './ReferenceImage';


const labels = ['A', 'B'] as const;
type Side = typeof labels[number];
type Lane = { name: string; note: string; reference: string };
type Draft = {
  title: string; question: string; decision: '' | Side;
  reason: string; next: string; A: Lane; B: Lane;
};
type Props = { entries: Entry[]; ready: boolean; busy: boolean; run: RunChange; onEntry: (entry: Entry) => void; onCapture: () => void };
const blank = (): Draft => ({ title: '', question: '', decision: '', reason: '', next: '', A: { name: '', note: '', reference: '' }, B: { name: '', note: '', reference: '' } });
const example: Draft = {
  title: 'What should this workspace feel like?',
  question: 'Choose a visual language for Creative Ecosystem that makes reference comparison easier without making the workspace feel generic.',
  decision: '', reason: '', next: '',
  A: { name: 'Poster system', note: 'Study Studio Dumbar for bold type, compact labels, and a clear first read. Risk: too much visual energy around the references.', reference: '' },
  B: { name: 'Editorial study', note: 'Study Osten Architects for space, image rhythm, and clearer reading order. Risk: the workspace may lose its distinct identity.', reference: '' },
};
export const isBoard = (entry: Entry) => entry.metadata.Workflow === 'Direction board';
function readDraft(entry: Entry): Draft {
  const m = entry.metadata;
  return { title: entry.title, question: entry.content, decision: m.Decision === 'A' || m.Decision === 'B' ? m.Decision : '',
    reason: m.Rationale || '', next: m['Next move'] || '',
    A: { name: m['Direction A'] || '', note: m['A observation'] || '', reference: m['A reference'] || '' },
    B: { name: m['Direction B'] || '', note: m['B observation'] || '', reference: m['B reference'] || '' } };
}

export default function DirectionStudio({ entries, ready, busy, run, onEntry, onCapture }: Props) {
  const [appearance, setAppearance] = useState<'soft' | 'original'>('soft');
  const [draft, setDraft] = useState<Draft>(blank);
  const [screen, setScreen] = useState<'example' | 'board'>('example');
  const [editing, setEditing] = useState<{ id: string; updated: string } | null>(null);
  const [brief, setBrief] = useState(false);
  const [inspect, setInspect] = useState<Entry | null>(null);
  const [zoom, setZoom] = useState(1);
  const boards = entries.filter(isBoard);
  const refs = entries.filter(entry => !isBoard(entry) && (entry.type === 'reference' || inModule(entry, 'taste-archive')));
  const update = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft(previous => ({ ...previous, [key]: value }));
  const lane = (side: Side, key: keyof Lane, value: string) => setDraft(previous => ({ ...previous, [side]: { ...previous[side], [key]: value } }));
  const open = (entry?: Entry, seed = false) => {
    setEditing(entry ? { id: entry.id, updated: entry.updatedAt } : null);
    setDraft(entry ? readDraft(entry) : seed ? { ...example } : blank());
    setScreen('board');
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    const old = entries.find(entry => editing?.id === entry.id);
    const entry = old || freshEntry('strategist-os');
    const valid = (id: string) => refs.some(item => item.id === id) ? id : '';
    const next: Entry = { ...entry, title: draft.title.trim(), content: draft.question.trim(), type: 'project',
      metadata: { ...entry.metadata, Workflow: 'Direction board', Decision: draft.decision,
        'Direction A': draft.A.name.trim(), 'Direction B': draft.B.name.trim(), 'A observation': draft.A.note.trim(), 'B observation': draft.B.note.trim(),
        'A reference': valid(draft.A.reference), 'B reference': valid(draft.B.reference), Rationale: draft.reason.trim(), 'Next move': draft.next.trim() } };
    let updated = '';
    const saved = await run(async () => { updated = await saveDirectionBoard(next, editing?.updated); }, 'Direction board saved.');
    if (saved) setEditing({ id: next.id, updated });
  };
  const current = screen === 'example' ? example : draft;
  return <section className="direction-studio" data-surface={appearance} aria-labelledby="direction-heading">
    <div className="direction-appearance">
      <span className="section-number">Workbench preview</span>
      <div className="direction-appearance-buttons" role="group" aria-label="Direction Studio appearance">
        <button type="button" aria-pressed={appearance === 'soft'} onClick={() => setAppearance('soft')}>Soft surfaces</button>
        <button type="button" aria-pressed={appearance === 'original'} onClick={() => setAppearance('original')}>Original</button>
      </div>
    </div>
    <header className="direction-hero">
      <div><p className="section-number">Working room / 01</p><h1 id="direction-heading">Direction<br/>{' '}<em>Studio.</em></h1>
        <p>Put two creative directions side by side. Choose what to take forward and keep the reason with the work.</p></div>
      <div className="direction-hero-side">
        <div className="direction-mark" aria-hidden="true"><i/><i/><i/><b>A <span>/</span> B</b></div>
        <button className="outline-button" onClick={() => setBrief(true)}><BookOpen size={16}/> Product brief</button>
      </div>
    </header>
    <div className="direction-workflow" aria-label="Creative workflow">
      <Link href="/taste-archive"><span>01</span> Collect <ArrowRight size={15}/></Link>
      <div aria-current="step"><span>02</span> Compare <SplitSquareHorizontal size={15}/></div>
      <div><span>03</span> Decide <ArrowDown size={15}/></div>
    </div>
    <div className="direction-toolbar">
      <div><p className="section-number">Your boards / {ready ? boards.length : '…'}</p>
        <div className="direction-board-tabs">
          <button type="button" className="direction-tab" aria-pressed={screen === 'example'} onClick={() => setScreen('example')}>Example</button>
          {boards.map(board => <button type="button" className="direction-tab" key={board.id} disabled={busy}
            aria-pressed={screen === 'board' && editing?.id === board.id} onClick={() => open(board)}>{board.title}</button>)}
        </div>
      </div>
      <button type="button" className="capture-button" disabled={!ready || busy} onClick={() => open()}><Plus size={16}/> New board</button>
    </div>
    <form className="direction-form" onSubmit={save}>
      <header className="direction-board-heading">
        <p className="section-number">{screen === 'example' ? 'Example board / Not saved' : editing ? 'Editing a saved board' : 'New direction board'}</p>
        {screen === 'example' ? <><h2>{example.title}</h2><p>{example.question}</p></> : <div className="direction-fields">
          <label>Board title<input required maxLength={100} value={draft.title} onChange={e => update('title', e.target.value)} placeholder="e.g. Creative Ecosystem visual language"/></label>
          <label>What decision are you making?<textarea value={draft.question} maxLength={1600} onChange={e => update('question', e.target.value)} placeholder="A question you can answer after comparing the references."/></label>
        </div>}
      </header>
      <div className="direction-comparison">
        {labels.map(side => {
          const option = current[side];
          const ref = refs.find(item => item.id === option.reference);
          return <article key={side} className="direction-lane">
            <header><span className="direction-letter">{side}</span>{screen === 'example' ? <h3>{option.name}</h3> :
              <label className="direction-name">Direction {side}<input value={option.name} maxLength={80} onChange={e => lane(side, 'name', e.target.value)} placeholder={side === 'A' ? 'e.g. Expressive typography' : 'e.g. Quiet editorial'}/></label>}</header>
            {screen === 'example' ? <div aria-hidden="true" className={'direction-study study-' + side}><i/><i/><strong>{side === 'A' ? 'FORM' : 'Page study'}</strong><small>{side === 'A' ? 'TYPE / RHYTHM' : 'Space / proportion'}</small></div> :
              <>
                <label>Reference for {side}<select value={ref?.id || ''} onChange={e => lane(side, 'reference', e.target.value)}>
                  <option value="">Choose from Taste Archive</option>{refs.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
                </select></label>
                {ref ? <div className="direction-reference">
                  <ReferenceImage src={ref.imageData || ref.imageUrl} title={ref.title}/>
                  <div>{(ref.imageData || ref.imageUrl) && <button type="button" className="outline-button" onClick={() => { setInspect(ref);setZoom(1); }}><Maximize2 size={14}/> Inspect image</button>}<button type="button" className="text-button" onClick={() => onEntry(ref)}>Open reference</button></div>
                </div> : <div className="direction-missing"><Scan size={21}/><span>{option.reference ? 'This reference is no longer in the archive.' : 'Add a saved reference to compare it here.'}</span><button className="text-button" type="button" onClick={onCapture}>Capture a reference</button></div>}
              </>}
            {screen === 'example' ? <p>{option.note}</p> : <label>What works in {side}?<textarea value={option.note} maxLength={1800} onChange={e => lane(side, 'note', e.target.value)} placeholder="Name one detail worth borrowing and one trade-off."/></label>}
          </article>;
        })}
      </div>
      <section className="direction-decision" aria-labelledby="decision-heading">
        <div><p className="section-number">03 / Make the call</p><h2 id="decision-heading">Keep the reason.</h2><p>A board is useful when it changes what you do next.</p></div>
        {screen === 'example' ? <div className="direction-example-end"><p>Try this brief against your own saved images. The example artwork is illustrative, not the original references.</p><button type="button" className="capture-button" disabled={!ready} onClick={() => open(undefined, true)}>Use this brief <ArrowRight size={16}/></button></div> :
          <div className="direction-fields">
            <label>Chosen direction<select value={draft.decision} onChange={e => update('decision', e.target.value as Draft['decision'])}><option value="">Still exploring</option><option value="A">A {draft.A.name && ' / ' + draft.A.name}</option><option value="B">B {draft.B.name && ' / ' + draft.B.name}</option></select></label>
            <label>Why this direction?<textarea required={!!draft.decision} value={draft.reason} maxLength={1800} onChange={e => update('reason', e.target.value)} placeholder="Record the evidence or trade-off that convinced you."/></label>
            <label>Next move<input value={draft.next} maxLength={240} onChange={e => update('next', e.target.value)} placeholder="e.g. Sketch two editorial layouts to test the reading order."/></label>
            <button type="submit" className="capture-button" disabled={!ready || busy}>{editing ? 'Save changes' : 'Save board'}</button>
          </div>}
      </section>
    </form>
    {inspect && <Dialog title={inspect.title} eyebrow="Reference inspection" className="direction-inspector" onClose={() => setInspect(null)}>
      <div className="direction-zoom" aria-label="Image scale">{[1, 1.5, 2].map(scale => <button type="button" key={scale} className="outline-button" aria-pressed={zoom === scale} onClick={() => setZoom(scale)}>{scale === 1 ? 'Fit width' : scale + '×'}</button>)}</div>
      <div className="direction-pan" tabIndex={0} aria-label="Reference image, scroll to inspect"><div style={{ width: String(100 * zoom) + '%' }}><ReferenceImage src={inspect.imageData || inspect.imageUrl} title={inspect.title}/></div></div>
    </Dialog>}
    {brief && <Dialog title="From reference to direction" eyebrow="Creative Ecosystem / Product brief" onClose={() => setBrief(false)}>
      <div className="direction-brief"><p><strong>Purpose:</strong> Use collected material to make a defensible creative decision, not to build another folder of inspiration.</p>
        <ol><li><strong>Collect</strong> once in Taste Archive. Retain the source and what caught your eye.</li><li><strong>Compare</strong> two directions against the same question. Preserve proportions, inspect details, and write down the trade-off.</li><li><strong>Decide</strong> what to carry forward and record the next action. Keep the source linked to the decision.</li></ol>
        <p><strong>First success test:</strong> Start with two saved references and leave a board with one named decision, a reason, and a next step. Aim to complete the workflow in under five minutes in a real trial, not as a claim about current usage.</p>
        <p><strong>Not in this release:</strong> Infinite canvas, cloud sync, collaboration, and AI tagging. Validate this loop before making it bigger.</p>
      </div>
    </Dialog>}
  </section>;
}
