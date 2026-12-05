import { emptyWorkspace, makeBackup, parseBackup } from './backup';
import { defaultSettings, inModule, type Backup, type Entry, type Relationship, type Settings, type Snapshot } from './model';

const stores = ['entries', 'relationships', 'settings'] as const;
type Store = (typeof stores)[number];

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('creative-ecosystem', 1);
    let blocked = false;
    request.onupgradeneeded = () => {
      for (const store of stores) {
        if (!request.result.objectStoreNames.contains(store)) request.result.createObjectStore(store, { keyPath: 'id' });
      }
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      blocked = true;
      reject(Error('Close other tabs using this workspace and try again.'));
    };
    request.onsuccess = () => {
      const database = request.result;
      if (blocked) { database.close(); return; }
      database.onversionchange = () => database.close();
      resolve(database);
    };
  });
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction<T>(names: Store[], mode: IDBTransactionMode, work: (tx: IDBTransaction) => Promise<T>): Promise<T> {
  const database = await openDatabase();
  try {
    const tx = database.transaction(names, mode);
    const done = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error || Error('The change could not be saved.'));
    });
    try {
      const [value] = await Promise.all([work(tx), done]);
      return value;
    } catch (error) {
      try { tx.abort(); } catch { /* The browser may already have aborted the transaction. */ }
      throw error;
    }
  } finally {
    database.close();
  }
}

async function readStoredWorkspace(): Promise<Snapshot> {
  return transaction([...stores], 'readonly', async tx => {
    const [entries, relationships, stored] = await Promise.all([
      result<Entry[]>(tx.objectStore('entries').getAll()),
      result<Relationship[]>(tx.objectStore('relationships').getAll()),
      result<(Settings & { id: string }) | undefined>(tx.objectStore('settings').get('workspace')),
    ]);
    const settings = stored ? { theme: stored.theme, sidebarCollapsed: stored.sidebarCollapsed, reduceMotion: stored.reduceMotion } : { ...defaultSettings };
    return { entries, relationships, settings };
  });
}

export async function exportWorkspace(): Promise<Backup> {
  return makeBackup(await readStoredWorkspace());
}

export async function readWorkspace(): Promise<Snapshot> {
  const stored = await exportWorkspace();
  try {
    parseBackup(stored);
  } catch {
    throw Error('Some stored records could not be opened. In Settings, export a copy of the original data or restore a valid backup.');
  }
  const { entries, relationships, settings } = stored;
  return { entries: entries.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)), relationships, settings };
}

export async function savePreferences(patch: Partial<Settings>) {
  await transaction(['settings'], 'readwrite', async tx => {
    const store = tx.objectStore('settings');
    const previous = await result<Settings | undefined>(store.get('workspace'));
    await result(store.put({ ...defaultSettings, ...previous, ...patch, id: 'workspace' }));
  });
}

export interface EntryChange {
  entry: Entry;
  expectedUpdatedAt?: string;
  // Only the selected membership edge is changed. Other manual connections are preserved.
  universe?: { previousId: string; nextId: string };
}

export async function saveEntry({ entry, expectedUpdatedAt, universe }: EntryChange) {
  await transaction(['entries', 'relationships'], 'readwrite', async tx => {
    const records = tx.objectStore('entries');
    const previous = await result<Entry | undefined>(records.get(entry.id));
    if (previous?.updatedAt !== expectedUpdatedAt) throw Error('This entry changed in another tab. Reopen it before saving.');
    if (!entry.title.trim()) throw Error('Give this entry a title.');
    if (universe && universe.previousId !== universe.nextId) {
      const connections = tx.objectStore('relationships');
      const links = await result<Relationship[]>(connections.getAll());
      if (universe.nextId) {
        const parent = await result<Entry | undefined>(records.get(universe.nextId));
        if (parent?.primaryModule !== 'worldbuilding' || parent.metadata.Category !== 'Universes' || parent.id === entry.id) {
          throw Error('The selected universe is unavailable. Choose another one.');
        }
        if (!links.some(r => r.sourceEntryId === entry.id && r.targetEntryId === parent.id && r.type === 'part-of')) {
          await result(connections.add({ id: crypto.randomUUID(), sourceEntryId: entry.id, targetEntryId: parent.id, type: 'part-of', createdAt: new Date().toISOString() } satisfies Relationship));
        }
      }
      for (const link of links.filter(r => r.type === 'part-of' && r.sourceEntryId === entry.id && r.targetEntryId === universe.previousId)) {
        await result(connections.delete(link.id));
      }
    }
    await result(records.put({ ...entry, updatedAt: new Date().toISOString() }));
  });
}

export async function connectEntries(source: string, target: string, type: Relationship['type']) {
  await transaction(['entries', 'relationships'], 'readwrite', async tx => {
    const records = tx.objectStore('entries');
    const links = tx.objectStore('relationships');
    const [from, to, existing] = await Promise.all([result(records.getKey(source)), result(records.getKey(target)), result<Relationship[]>(links.getAll())]);
    if (!from || !to || source === target) throw Error('Choose two different entries that exist in this workspace.');
    if (existing.some(link => link.sourceEntryId === source && link.targetEntryId === target && link.type === type)) throw Error('These entries already have that connection.');
    await result(links.add({ id: crypto.randomUUID(), sourceEntryId: source, targetEntryId: target, type, createdAt: new Date().toISOString() } satisfies Relationship));
  });
}

export async function deleteConnection(id: string) {
  await transaction(['relationships'], 'readwrite', async tx => { await result(tx.objectStore('relationships').delete(id)); });
}

export async function deleteEntry(id: string) {
  await transaction(['entries', 'relationships'], 'readwrite', async tx => {
    const links = tx.objectStore('relationships');
    const records = await result<Relationship[]>(links.getAll());
    for (const link of records.filter(link => link.sourceEntryId === id || link.targetEntryId === id)) {
      await result(links.delete(link.id));
    }
    await result(tx.objectStore('entries').delete(id));
  });
}

export async function restoreBackup(input: Backup) {
  const backup = parseBackup(input);
  await transaction([...stores], 'readwrite', async tx => {
    await Promise.all(stores.map(name => result(tx.objectStore(name).clear())));
    await Promise.all([
      ...backup.entries.map(entry => result(tx.objectStore('entries').add(entry))),
      ...backup.relationships.map(link => result(tx.objectStore('relationships').add(link))),
      result(tx.objectStore('settings').put({ ...backup.settings, id: 'workspace' })),
    ]);
  });
}


/** A board and its archive links commit together. No new store or backup version. */
export async function saveDirectionBoard(entry: Entry, expectedUpdatedAt?: string) {
  return transaction(['entries', 'relationships'], 'readwrite', async tx => {
    const records = tx.objectStore('entries');
    const links = tx.objectStore('relationships');
    const previous = await result<Entry | undefined>(records.get(entry.id));
    if (previous?.updatedAt !== expectedUpdatedAt) throw Error('This board changed in another tab. Reopen it before saving.');
    if (!entry.title.trim()) throw Error('Give this board a title.');
    if (entry.metadata.Decision && !entry.metadata.Rationale.trim()) throw Error('Add the reason for your decision.');
    const keys = ['A reference', 'B reference'];
    const targets = new Set(keys.map(key => entry.metadata[key]).filter(Boolean));
    for (const target of targets) {
      const source = await result<Entry | undefined>(records.get(target));
      if (!source || source.id === entry.id || source.metadata.Workflow === 'Direction board' ||
          (source.type !== 'reference' && !inModule(source, 'taste-archive'))) {
        throw Error('A selected reference is no longer available. Choose an existing reference.');
      }
    }
    const previousTargets = new Set(keys.map(key => previous?.metadata[key]).filter(Boolean));
    const existing = (await result<Relationship[]>(links.getAll()))
      .filter(link => link.sourceEntryId === entry.id && link.type === 'references');
    for (const edge of existing) {
      if (previousTargets.has(edge.targetEntryId) && !targets.has(edge.targetEntryId)) await result(links.delete(edge.id));
    }
    const now = new Date().toISOString();
    await result(records.put({ ...entry, updatedAt: now }));
    for (const target of targets) {
      if (!existing.some(edge => edge.targetEntryId === target)) {
        await result(links.add({ id: crypto.randomUUID(), sourceEntryId: entry.id, targetEntryId: target, type: 'references', createdAt: now } satisfies Relationship));
      }
    }
    return now;
  });
}

export const resetWorkspace = () => restoreBackup(makeBackup(emptyWorkspace()));
