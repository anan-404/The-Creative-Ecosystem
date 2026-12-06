export const modules = [
  { id: 'brand-xray', name: 'Brand X-Ray', domain: 'Strategic intelligence', symbol: '✳', description: 'Understand how brands operate, differentiate and create meaning.', collection: 'Brand research', action: 'New research', entryType: 'research' },
  { id: 'taste-archive', name: 'The Taste Archive', domain: 'Creative intelligence', symbol: '◈', description: 'Collect references and record what makes them work.', collection: 'Reference archive', action: 'New reference', entryType: 'reference' },
  { id: 'culture-intelligence', name: 'Culture Intelligence', domain: 'Cultural intelligence', symbol: '◉', description: 'Observe cultural movements and distinguish evidence from interpretation.', collection: 'Field observations', action: 'New observation', entryType: 'observation' },
  { id: 'strategist-os', name: 'Strategist OS', domain: 'Professional systems', symbol: '▦', description: 'Take strategic projects from the first question to delivery.', collection: 'Project workspace', action: 'New project', entryType: 'project' },
  { id: 'command-centre', name: 'Command Centre', domain: 'Commercial operations', symbol: '⌁', description: 'Track opportunities, next actions and follow-up dates.', collection: 'Opportunity pipeline', action: 'New opportunity', entryType: 'research' },
  { id: 'worldbuilding', name: 'Worldbuilding Engine', domain: 'Original intellectual property', symbol: '◎', description: 'Develop fictional universes and the people, places and histories within them.', collection: 'World archive', action: 'New world entry', entryType: 'note' },
  { id: 'laboratory', name: 'The Laboratory', domain: 'Research and development', symbol: '△', description: 'Document a hypothesis, the process used to test it and what you learned.', collection: 'Experiment archive', action: 'New experiment', entryType: 'experiment' },
  { id: 'cortex', name: 'The Cortex', domain: 'Shared knowledge and intelligence', symbol: '✣', description: 'Search your entries and trace the connections between them.', collection: 'Knowledge library', action: 'New entry', entryType: 'note' },
] as const;

export const activeModules = [modules[1], modules[0], modules[3], modules[7]];

export type Module = (typeof modules)[number];
export type ModuleId = Module['id'];
const legacyDestinations = { 'culture-intelligence': 'taste-archive', 'command-centre': 'strategist-os', worldbuilding: 'cortex', laboratory: 'strategist-os' } as const;
export const tasteCategories = ['Visual', 'Culture', 'Typography', 'Campaign', 'Note'] as const;
export type TasteCategory = (typeof tasteCategories)[number];

export function activeModuleId(id: ModuleId) {
  return id in legacyDestinations ? legacyDestinations[id as keyof typeof legacyDestinations] : id;
}
export const workspaceViews = { dashboard: 'Overview', 'direction-studio': 'Direction Studio', settings: 'Settings' } as const;
export type PageId = ModuleId | keyof typeof workspaceViews;
export const types = ['idea', 'note', 'observation', 'reference', 'insight', 'question', 'project', 'experiment', 'research'] as const;
export type EntryType = (typeof types)[number];
export const relationshipTypes = ['inspires', 'supports', 'references', 'contradicts', 'relates-to', 'derived-from', 'part-of'] as const;
export type RelationshipType = (typeof relationshipTypes)[number];

export const maxVisualFrames = 12;

export function visualFrames(entry: Pick<Entry, 'imageData' | 'imageUrl' | 'imageFrames'>): string[] {
  const first = entry.imageData || entry.imageUrl;
  return first ? [first, ...(entry.imageFrames ?? [])] : [];
}

export function withVisualFrames(entry: Entry, frames: string[]): Entry {
  const [first, ...rest] = frames;
  const local = first?.startsWith('data:image/');
  return { ...entry, imageData: local ? first : undefined, imageUrl: local ? undefined : first, imageFrames: rest.length ? rest : undefined };
}

export interface Entry {
  id: string;
  title: string;
  content: string;
  type: EntryType;
  primaryModule: ModuleId;
  associatedModules: ModuleId[];
  tags: string[];
  sourceUrl?: string;
  imageUrl?: string;
  imageData?: string;
  /** Additional visual frames in story order, after the cover. */
  imageFrames?: string[];
  createdAt: string;
  updatedAt: string;
  metadata: Record<string, string>;
}

export interface Relationship {
  id: string;
  sourceEntryId: string;
  targetEntryId: string;
  type: RelationshipType;
  createdAt: string;
}

export interface Settings {
  theme: 'dark' | 'light' | 'system';
  sidebarCollapsed: boolean;
  reduceMotion: boolean;
}

export interface Snapshot {
  entries: Entry[];
  relationships: Relationship[];
  settings: Settings;
}

export interface Backup extends Snapshot {
  schemaVersion: 1;
  exportedAt: string;
}

export const defaultSettings: Settings = { theme: 'dark', sidebarCollapsed: false, reduceMotion: false };

export function moduleById(id: ModuleId): Module {
  return modules.find(module => module.id === id)!;
}

export function inModule(entry: Entry, id: ModuleId) {
  return id === 'cortex' || [entry.primaryModule, ...entry.associatedModules].some(module => activeModuleId(module) === id);
}

export function tasteCategory(entry: Entry): TasteCategory {
  if (entry.primaryModule === 'culture-intelligence') return 'Culture';
  switch (entry.metadata.Category) {
    case 'Typography': return 'Typography';
    case 'Campaign': case 'Advertising': return 'Campaign';
    case 'Culture': case 'Cultural artifacts': return 'Culture';
    case 'Note': return 'Note';
    case 'Visual': return 'Visual';
    default: return entry.associatedModules.includes('culture-intelligence') ? 'Culture' : entry.type === 'note' ? 'Note' : 'Visual';
  }
}

export function entryType(entry: Entry): EntryType {
  return entry.primaryModule === 'laboratory' ? 'experiment' : entry.type;
}

export function matchesEntry(entry: Entry, query: string) {
  const ids = [entry.primaryModule, ...entry.associatedModules];
  const domains = [...new Set([...ids, ...ids.map(activeModuleId)])].map(moduleById);
  const text = [entry.title, entry.content, entryType(entry), inModule(entry, 'taste-archive') ? tasteCategory(entry) : '', ...entry.tags, ...Object.values(entry.metadata),
    ...domains.flatMap(domain => [domain.id, domain.name, domain.domain])].join(' ').toLowerCase();
  return query.trim().toLowerCase().split(/\s+/).every(word => text.includes(word));
}

export function isWebUrl(value: string) {
  try {
    return ['https:', 'http:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

export function freshEntry(module: ModuleId, quick = false, type?: EntryType): Entry {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(), title: '', content: '', type: type ?? (quick && module === 'cortex' ? 'note' : moduleById(module).entryType),
    primaryModule: module, associatedModules: [], tags: [], createdAt: now, updatedAt: now,
    metadata: type === 'experiment' ? { Status: 'Concept' } : quick ? {} : initialMetadata(module),
  };
}

function initialMetadata(id: ModuleId): Record<string, string> {
  switch (id) {
    case 'brand-xray': return { Category: 'Brand diagnostics' };
    case 'strategist-os': return { Status: 'Planning' };
    case 'command-centre': return { Category: 'Client pipeline', Status: 'Identified' };
    case 'worldbuilding': return { Category: 'Universes' };
    case 'laboratory': return { Status: 'Concept' };
    default: return {};
  }
}

export function displayDate(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}
