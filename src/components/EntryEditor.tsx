'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, ImagePlus, X } from 'lucide-react';
import Dialog from './Dialog';
import ReferenceImage from './ReferenceImage';
import { imageAccept, readReferenceImage, transferredImage } from '@/lib/reference-image';
import { activeModuleId, activeModules, entryType, isWebUrl, maxVisualFrames, moduleById, tasteCategories, tasteCategory, types, visualFrames, withVisualFrames, type Entry, type ModuleId } from '@/lib/model';
import { templates } from '@/lib/templates';
import { saveEntry } from '@/lib/database';
import type { RunChange } from '@/hooks/use-workspace';

type Props = { original: Entry; editing: boolean; entries: Entry[]; busy: boolean; error: string; run: RunChange; onClose: () => void; initialImage?: File };
type LinkPreview = { url: string; title?: string; image?: string };
const prompts = ['What makes this work?', 'Why did you stop scrolling for this?', "What's the tension here?"];
let nextPrompt = 0;

export default function EntryEditor({ original, editing, entries, busy, error, run, onClose, initialImage }: Props) {
  const [entry, setEntry] = useState(original);
  const [tagInput, setTagInput] = useState('');
  const [tagsOpen, setTagsOpen] = useState(false);
  const [invalid, setInvalid] = useState('');
  const [reading, setReading] = useState(Boolean(initialImage));
  const [filename, setFilename] = useState('');
  const [promptIndex, setPromptIndex] = useState(0);
  const [preview, setPreview] = useState<LinkPreview>();
  const [hiddenCover, setHiddenCover] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const tagField = useRef<HTMLInputElement>(null);
  const attachment = useRef(0);
  const promptAssigned = useRef(false);
  const set = <K extends keyof Entry>(key: K, value: Entry[K]) => setEntry(previous => ({ ...previous, [key]: value }));

  async function attach(file?: File) {
    if (!file) return;
    const attempt = ++attachment.current;
    setReading(true);
    setInvalid('');
    try {
      const image = await readReferenceImage(file);
      if (attempt !== attachment.current) return;
      setEntry(previous => ({ ...previous, imageData: image, imageUrl: undefined }));
      setFilename(file.name.replace(/\.[^.]+$/, ''));
    } catch (cause) {
      if (attempt === attachment.current) setInvalid(cause instanceof Error ? cause.message : 'Could not read this image.');
    } finally {
      if (attempt === attachment.current) setReading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!promptAssigned.current) {
        promptAssigned.current = true;
        setPromptIndex(nextPrompt++ % prompts.length);
      }
      void attach(initialImage);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialImage]);

  useEffect(() => { if (tagsOpen) tagField.current?.focus(); }, [tagsOpen]);

  const rawLink = entry.sourceUrl?.trim() || '';
  const url = isWebUrl(rawLink) ? rawLink : '';
  const domain = url ? new URL(url).hostname.replace(/^www\./i, '') : '';
  useEffect(() => {
    if (!url || (editing && url === original.sourceUrl)) return;
    const request = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch('/api/link-preview?url=' + encodeURIComponent(url), { signal: request.signal });
        if (response.ok) {
          const data = await response.json();
          if (!request.signal.aborted) setPreview({ ...data, url });
        }
      } catch { /* The domain remains available while offline or when a page blocks previews. */ }
    }, 320);
    return () => { clearTimeout(timer); request.abort(); };
  }, [url, editing, original.sourceUrl]);

  const linkPreview = preview?.url === url ? preview : undefined;
  const cover = hiddenCover === url ? undefined : linkPreview?.image;
  const media = entry.imageData || entry.imageUrl || cover;
  const frames = visualFrames(entry);
  async function addFrames(files: File[]) {
    if (!files.length || busy || reading) return;
    if (frames.length + files.length > maxVisualFrames) {
      setInvalid('A storyboard can hold up to ' + maxVisualFrames + ' frames.'); return;
    }
    const attempt = ++attachment.current;
    setInvalid(''); setReading(true);
    try {
      const images: string[] = [];
      for (const file of files) images.push(await readReferenceImage(file));
      if (attempt === attachment.current) setEntry(previous => withVisualFrames(previous, [...visualFrames(previous), ...images]));
    } catch (cause) {
      if (attempt === attachment.current) setInvalid(cause instanceof Error ? cause.message : 'Could not prepare the storyboard.');
    } finally { if (attempt === attachment.current) setReading(false); }
  }
  function changeFrame(index: number, offset?: number) {
    if (offset === undefined) setHiddenCover(url);
    setEntry(previous => {
      const next = visualFrames(previous);
      if (offset === undefined) next.splice(index, 1);
      else if (index + offset >= 0 && index + offset < next.length) {
        [next[index], next[index + offset]] = [next[index + offset], next[index]];
      }
      return withVisualFrames(previous, next);
    });
  }
  const activeDomain = activeModuleId(entry.primaryModule);
  const gallery = activeDomain === 'taste-archive';
  const fields = templates[activeDomain === 'strategist-os' && entryType(entry) === 'experiment' ? 'laboratory' : entry.primaryModule]
    .filter(field => !gallery || field.label !== 'Category');
  const normalizedTags = new Set(entry.tags.map(tag => tag.toLowerCase()));
  const suggestions = tagInput.trim() ? [...new Set(entries.flatMap(item => item.tags.map(tag => tag.toLowerCase())))]
    .filter(tag => tag.includes(tagInput.trim().toLowerCase()) && !normalizedTags.has(tag)).slice(0, 5) : [];

  const addTag = (value: string) => {
    const tag = value.trim().toLowerCase();
    if (tag && !normalizedTags.has(tag)) set('tags', [...entry.tags, tag]);
    setTagInput('');
  };

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    if (reading || busy) return;
    if (rawLink && !url) { setInvalid('Use a full http or https link.'); return; }
    if (!entry.content.trim() && !url && !media && !(editing && entry.title.trim())) {
      setInvalid('Add an image, link or thought.');
      return;
    }
    const title = entry.title.trim() || linkPreview?.title || domain || filename
      || entry.content.trim().split(/\s+/).slice(0, 6).join(' ') || 'Untitled reference';
    const pendingTag = tagInput.trim().toLowerCase();
    const tags = pendingTag && !normalizedTags.has(pendingTag) ? [...entry.tags, pendingTag] : entry.tags;
    const saved = { ...entry, title, tags, sourceUrl: url || undefined,
      imageUrl: entry.imageUrl || (!entry.imageData ? cover : undefined),
      associatedModules: entry.associatedModules.filter(id => id !== entry.primaryModule) };
    setInvalid('');
    if (await run(() => saveEntry({ entry: saved, expectedUpdatedAt: editing ? original.updatedAt : undefined }), 'Entry saved.')) onClose();
  }

  return <Dialog title={editing ? 'Edit entry' : entryType(entry) === 'experiment' ? 'New experiment' : 'Quick capture'}
    eyebrow={moduleById(activeDomain).name} busy={busy} initialFocus="[name=reflection]" onClose={onClose} className="composer-dialog"
    onPaste={event => {
      const file = transferredImage(event.clipboardData);
      const link = event.clipboardData.getData('text/plain').trim();
      const target = event.target;
      if (file) { event.preventDefault(); if (!busy) void attach(file); }
      else if (isWebUrl(link) && !(target instanceof HTMLInputElement) && (target instanceof HTMLTextAreaElement ? target.name === 'reflection' && !entry.content : true)) {
        event.preventDefault();
        set('sourceUrl', link);
      }
    }}
    onKeyDown={event => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') { event.preventDefault(); void submit(); }
    }}>
    <form noValidate onSubmit={submit}>
      <div className="media-drop" onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; }}
        onDrop={event => { event.preventDefault(); if (!busy) void attach(transferredImage(event.dataTransfer)); }}>
        {media ? <>
          <ReferenceImage src={media} title={cover && media === cover ? 'Source cover' : 'Selected image preview'}/>
          <div className="media-actions">
            <button type="button" className="icon-button" aria-label="Replace image" onClick={() => fileInput.current?.click()} disabled={busy}><ImagePlus size={18}/></button>
            <button type="button" className="icon-button" aria-label="Remove image" disabled={busy} onClick={() => {
              attachment.current++;
              setReading(false);
              setFilename('');
              setHiddenCover(url);
              setEntry(previous => withVisualFrames(previous, visualFrames(previous).slice(1)));
            }}><X size={18}/></button>
          </div>
        </> : <button type="button" className="upload-button" disabled={busy} onClick={() => fileInput.current?.click()}>
          <ImagePlus size={19} aria-hidden="true"/> Drop or paste an image, or <u>choose a file</u>
        </button>}
        <input hidden ref={fileInput} type="file" accept={imageAccept} aria-label="Upload image" disabled={busy}
          onChange={event => { void attach(event.target.files?.[0]); event.target.value = ''; }}/>
      </div>
      {reading && <p className="meta" role="status">Preparing image…</p>}
      <details className="storyboard-editor">
        <summary>Storyboard{frames.length > 1 ? ' / ' + frames.length + ' frames' : ''}</summary>
        <label className="storyboard-upload">Add storyboard images<input type="file" accept={imageAccept} multiple disabled={busy || reading || frames.length >= maxVisualFrames}
          onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ''; void addFrames(files); }}/></label>
        <p className="muted">Up to {maxVisualFrames} frames. The first frame is your cover.</p>
        {frames.length > 0 && <ol className="storyboard-editor-list">{frames.map((src, index) => <li key={index}>
          <ReferenceImage src={src} title={'Frame ' + (index + 1)}/><small>{index + 1}{index === 0 ? ' / Cover' : ''}</small>
          <div><button type="button" className="icon-button" aria-label={'Move frame ' + (index + 1) + ' earlier'} disabled={busy || reading || index === 0} onClick={() => changeFrame(index, -1)}><ArrowLeft size={15}/></button>
            <button type="button" className="icon-button" aria-label={'Move frame ' + (index + 1) + ' later'} disabled={busy || reading || index === frames.length - 1} onClick={() => changeFrame(index, 1)}><ArrowRight size={15}/></button>
            <button type="button" className="icon-button" aria-label={'Remove frame ' + (index + 1)} disabled={busy || reading} onClick={() => changeFrame(index)}><X size={15}/></button></div>
        </li>)}</ol>}
      </details>
      <label className="link-bar"><ArrowUpRight size={16} aria-hidden="true"/><input aria-label="Source URL" type="url"
        placeholder="Add a source link (optional)" value={entry.sourceUrl || ''} onChange={event => {
          setInvalid('');
          set('sourceUrl', event.target.value);
        }}/>{domain && <small>{domain}</small>}</label>
      {linkPreview?.title && <p className="source-title">{linkPreview.title}</p>}
      <textarea className="reflection" name="reflection" aria-label="Reflection" rows={3} placeholder={prompts[promptIndex]}
        value={entry.content} onChange={event => set('content', event.target.value)}/>
      <input className="composer-title" name="title" aria-label="Title (optional)" placeholder="Add a title (optional)"
        value={entry.title} onChange={event => set('title', event.target.value)}/>
      {fields.length > 0 && <details className="composer-fields"><summary>{entryType(entry) === 'experiment' ? 'Experiment details' : 'Entry details'}</summary>
        <div className="form-grid">{fields.map(field => {
          const value = entry.metadata[field.label] || '';
          const update = (next: string) => set('metadata', { ...entry.metadata, [field.label]: next });
          return <label key={field.label}>{field.label}{field.choices ? <select value={value} onChange={event => update(event.target.value)}>
            <option value="">Choose {field.label.toLowerCase()}</option>{value && !field.choices.includes(value) && <option>{value}</option>}
            {field.choices.map(choice => <option key={choice}>{choice}</option>)}
          </select> : field.kind === 'long' ? <textarea rows={2} value={value} onChange={event => update(event.target.value)}/>
            : <input type={field.kind === 'date' || field.kind === 'number' ? field.kind : 'text'} value={value} onChange={event => update(event.target.value)}/>}</label>;
        })}</div>
      </details>}
      {(invalid || error) && <p className="alert" role="alert">{invalid || error}</p>}
      <div className="composer-toolbar">
        <label><span className="sr-only">Module</span><select value={entry.primaryModule} onChange={event => set('primaryModule', event.target.value as ModuleId)}>
          {activeDomain !== entry.primaryModule && <option value={entry.primaryModule}>{moduleById(activeDomain).name}</option>}
          {activeModules.filter(item => item.id !== activeDomain || entry.primaryModule === activeDomain).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <label><span className="sr-only">Entry type</span><select value={entryType(entry)} onChange={event => {
          const type = event.target.value as Entry['type'];
          setEntry(previous => ({ ...previous, type,
            primaryModule: previous.primaryModule === 'laboratory' ? 'strategist-os' : previous.primaryModule,
            metadata: !editing && activeDomain === 'strategist-os' ? { ...previous.metadata, Status: type === 'experiment' ? 'Concept' : 'Planning' } : previous.metadata }));
        }}>{types.map(type => <option key={type} value={type}>{type[0].toUpperCase() + type.slice(1)}</option>)}</select></label>
        {gallery && <label><span className="sr-only">Category</span><select value={tasteCategory(entry)} onChange={event => {
          setEntry(previous => ({ ...previous, primaryModule: previous.primaryModule === 'culture-intelligence' ? 'taste-archive' : previous.primaryModule,
            metadata: { ...previous.metadata, Category: event.target.value } }));
        }}>{tasteCategories.map(category => <option key={category}>{category}</option>)}</select></label>}
        <button className="composer-tags" type="button" aria-expanded={tagsOpen} onClick={() => setTagsOpen(!tagsOpen)}>Tags{entry.tags.length > 0 && <span> · {entry.tags.length}</span>}</button>
        <button className="capture-button" type="submit" aria-keyshortcuts="Control+Enter Meta+Enter" disabled={busy || reading}>Save entry <ArrowUpRight aria-hidden="true" size={15}/></button>
      </div>
      {tagsOpen && <div className="tag-panel">
            <div className="tag-chips">{entry.tags.map(tag => <span key={tag}>{tag} <button type="button" aria-label={'Remove tag ' + tag}
              onClick={() => set('tags', entry.tags.filter(item => item !== tag))}>×</button></span>)}
              <input ref={tagField} aria-label="Add tags" placeholder="Add a tag" value={tagInput} onChange={event => setTagInput(event.target.value)}
                onKeyDown={event => { if (!event.metaKey && !event.ctrlKey && (event.key === 'Enter' || event.key === ',')) { event.preventDefault(); addTag(tagInput); } }}/>
            </div>
            {suggestions.length > 0 && <div className="tag-suggestions">{suggestions.map(tag => <button type="button" key={tag} onClick={() => addTag(tag)}>{tag}</button>)}</div>}
      </div>}
    </form>
  </Dialog>;
}
