import { defaultSettings, isWebUrl, maxVisualFrames, modules, relationshipTypes, types, type Backup, type Entry, type Relationship, type Settings, type Snapshot } from './model';
import { isLocalReferenceImage } from './reference-image';

const object = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === 'string';
const id = (value: unknown) => text(value) && value.trim().length > 0;
const date = (value: unknown) => text(value) && Number.isFinite(Date.parse(value));
const webLink = (value: unknown) => value === undefined || value === '' || (text(value) && isWebUrl(value));
const moduleId = (value: unknown) => modules.some(module => module.id === value);

function validSettings(value: unknown): value is Settings {
  return object(value) && ['dark', 'light', 'system'].some(theme => theme === value.theme)
    && typeof value.reduceMotion === 'boolean' && typeof value.sidebarCollapsed === 'boolean';
}

function validEntry(value: unknown): value is Entry {
  return object(value) && id(value.id) && id(value.title) && text(value.content)
    && types.some(type => type === value.type) && moduleId(value.primaryModule)
    && Array.isArray(value.associatedModules) && value.associatedModules.every(moduleId)
    && Array.isArray(value.tags) && value.tags.every(text)
    && webLink(value.sourceUrl) && webLink(value.imageUrl)
    && (value.imageData === undefined || isLocalReferenceImage(value.imageData))
    && (value.imageFrames === undefined || (Array.isArray(value.imageFrames) && value.imageFrames.length < maxVisualFrames
      && (isLocalReferenceImage(value.imageData) || (text(value.imageUrl) && isWebUrl(value.imageUrl)))
      && value.imageFrames.every(frame => isLocalReferenceImage(frame) || (text(frame) && isWebUrl(frame)))))
    && date(value.createdAt) && date(value.updatedAt)
    && object(value.metadata) && Object.values(value.metadata).every(text);
}

function validRelationship(value: unknown): value is Relationship {
  return object(value) && id(value.id) && id(value.sourceEntryId) && id(value.targetEntryId)
    && value.sourceEntryId !== value.targetEntryId && date(value.createdAt)
    && relationshipTypes.some(type => type === value.type);
}

export function parseBackup(value: unknown): Backup {
  if (!object(value) || value.schemaVersion !== 1) throw Error('Choose a Creative Ecosystem backup with schema version 1.');
  if (!date(value.exportedAt) || !validSettings(value.settings)) throw Error('The backup contains invalid settings or an invalid export date.');
  const { entries, relationships, settings } = value;
  if (!Array.isArray(entries) || !entries.every(validEntry)) throw Error('An entry has an invalid field, link, date or module.');
  if (!Array.isArray(relationships) || !relationships.every(validRelationship)) throw Error('A connection in the backup is invalid.');
  const ids = new Set(entries.map(entry => entry.id));
  if (ids.size !== entries.length || new Set(relationships.map(link => link.id)).size !== relationships.length) {
    throw Error('The backup contains duplicate record IDs.');
  }
  if (relationships.some(link => !ids.has(link.sourceEntryId) || !ids.has(link.targetEntryId))) {
    throw Error('A connection points to a missing entry.');
  }
  return { schemaVersion: 1, exportedAt: value.exportedAt as string, entries, relationships, settings };
}

export function makeBackup(snapshot: Snapshot): Backup {
  return { schemaVersion: 1, exportedAt: new Date().toISOString(), ...snapshot };
}

export const emptyWorkspace = (): Snapshot => ({ entries: [], relationships: [], settings: { ...defaultSettings } });
