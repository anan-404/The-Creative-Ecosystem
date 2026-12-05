import { readFile } from 'node:fs/promises';
import { test as base, expect, type Page } from '@playwright/test';
import type { Backup } from '../src/lib/model';

// Each test uses a temporary browser context and a separate origin from the user's app.
const test = base.extend<{ browserErrors: void }>({
  browserErrors: [async ({ page, context }, use) => {
    const errors: string[] = [];
    const monitor = (tab: Page) => {
      tab.on('pageerror', error => errors.push(error.message));
      tab.on('console', message => {
        if (message.type() === 'error' && !message.location().url.startsWith('https://gallery.example.test/missing')) errors.push(message.text());
      });
    };
    monitor(page);
    context.on('page', monitor);
    await use();
    expect(errors, 'browser console and uncaught runtime errors').toEqual([]);
  }, { auto: true }],
});

const routes = [
  ['taste-archive', 'The Taste Archive'], ['brand-xray', 'Brand X-Ray'],
  ['strategist-os', 'Strategist OS'], ['cortex', 'The Cortex'],
];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('checkWelcome')) localStorage.setItem('ce_welcome_seen', 'true');
  });
});

async function go(page: Page, path: string) {
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('button', { name: 'Quick capture', exact: true })).toBeEnabled();
}
const dialog = (page: Page) => page.getByRole('dialog');
const row = (page: Page, title: string) => page.locator('.entry-row,.reference-card').filter({ hasText: title });

async function capture(page: Page, title: string) {
  await page.getByRole('button', { name: 'Quick capture', exact: true }).click();
  await dialog(page).getByLabel('Title (optional)', { exact: true }).fill(title);
  await dialog(page).getByLabel('Reflection').fill('A saved thought.');
  await dialog(page).getByRole('button', { name: 'Save entry' }).click();
  await expect(dialog(page)).toHaveCount(0);
}

async function exportBackup(page: Page): Promise<Backup> {
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  const file = await (await download).path();
  expect(file).toBeTruthy();
  return JSON.parse(await readFile(file!, 'utf8'));
}

async function chooseBackup(page: Page, data: unknown) {
  const picker = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import backup' }).click();
  await (await picker).setFiles({ name: 'workspace.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
}

test('studio desk, focused navigation and legacy route redirects', async ({ page, request }) => {
  await go(page, '/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Studio desk.');
  const domains = page.getByRole('navigation', { name: 'Domains' });
  await expect(domains.getByRole('link')).toHaveCount(4);
  await expect(page.getByRole('group', { name: 'Ecosystem map' })).toHaveCount(0);
  await domains.getByRole('link', { name: /Brand X-Ray/ }).click();
  const nav = page.getByRole('navigation', { name: 'Workspace' });
  await expect(nav.getByRole('link')).toHaveCount(6);
  for (const [path, name] of routes) {
    await nav.getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp('/' + path + '$'));
    await expect(page.getByRole('heading', { level: 1 })).toContainText(name);
  }
  for (const [old, destination] of [
    ['culture-intelligence', 'taste-archive'], ['command-centre', 'strategist-os'],
    ['worldbuilding', 'cortex'], ['laboratory', 'strategist-os'],
  ]) {
    const response = await request.get('/' + old);
    expect(new URL(response.url()).pathname).toBe('/' + destination);
  }
  expect((await request.get('/unknown-module')).status()).toBe(404);
});

test('welcome plays once, supports skipping and can be replayed from Settings', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    sessionStorage.setItem('checkWelcome', 'true');
    localStorage.removeItem('ce_welcome_seen');
  });
  await page.reload();
  const welcome = page.getByRole('dialog', { name: 'Welcome to The Creative Ecosystem' });
  await expect(welcome).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(welcome).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Studio desk.' })).toBeVisible();
  await expect(welcome).toHaveCount(0);
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  const replay = page.getByRole('button', { name: 'Replay Welcome Intro' });
  await replay.click();
  await expect(welcome).toBeVisible();
  await welcome.getByRole('button', { name: /Enter Studio/ }).click();
  await expect(replay).toBeFocused();
  await replay.click();
  await expect(welcome).toBeVisible();
  await expect(welcome).toHaveCount(0, { timeout: 4500 });
  expect(await page.evaluate(() => localStorage.getItem('ce_welcome_seen'))).toBe('true');
});

test('capture, persistence, edit, category filters and independent keyboard search', async ({ page }) => {
  await go(page, '/taste-archive');
  const trigger = page.getByRole('button', { name: 'New reference' });
  await trigger.click();
  await expect(dialog(page).getByRole('combobox', { name: 'Module', exact: true })).toHaveValue('taste-archive');
  await dialog(page).getByLabel('Reflection').fill('A study of hand-painted lettering in old markets.');
  await dialog(page).getByRole('combobox', { name: 'Category', exact: true }).selectOption('Culture');
  await dialog(page).getByText('Tags', { exact: true }).click();
  const tags = dialog(page).getByLabel('Add tags');
  await tags.fill('Lettering');
  await tags.press(',');
  await tags.fill('Signage');
  await tags.press('Enter');
  await expect(dialog(page).getByRole('button', { name: 'Remove tag signage' })).toBeVisible();
  await tags.press('Control+Enter');
  await expect(dialog(page)).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await page.getByLabel('Filter entries').selectOption('Culture');
  await row(page, 'A study of hand-painted lettering in').click();
  await dialog(page).getByRole('button', { name: 'Edit entry' }).click();
  await dialog(page).getByLabel('Title (optional)').fill('Street lettering');
  await dialog(page).getByRole('button', { name: 'Save entry' }).click();
  await page.getByLabel('Search entries', { exact: true }).fill('signage');
  await expect(row(page, 'Street lettering')).toBeVisible();
  await page.getByLabel('Search entries', { exact: true }).fill('no matches');
  await expect(page.getByText('No matching entries.')).toBeVisible();
  await page.keyboard.press('Control+k');
  const search = dialog(page).getByRole('combobox');
  await expect(search).toBeFocused();
  await search.fill('Command Centre');
  await expect(dialog(page).getByRole('option')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Search entries', { exact: true })).toHaveValue('no matches');
  await page.keyboard.press('Meta+k');
  await expect(search).toHaveValue('');
  await search.fill('Street lettering');
  await page.keyboard.press('Enter');
  await expect(dialog(page).getByRole('heading', { name: 'Street lettering', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+k');
  await search.fill('settings');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/settings$/);
  await expect(dialog(page)).toHaveCount(0);
});

test('relationships, backlinks, deletion, JSON replacement and invalid imports', async ({ page }) => {
  await go(page, '/cortex');
  await capture(page, 'Observation A');
  await capture(page, 'Project B');
  await row(page, 'Observation A').click();
  await dialog(page).getByRole('combobox', { name: 'Relationship', exact: true }).selectOption('supports');
  await dialog(page).getByRole('combobox', { name: 'Connect to', exact: true }).selectOption({ label: 'Project B' });
  await dialog(page).getByRole('button', { name: 'Add connection' }).click();
  await dialog(page).getByRole('button', { name: /Outgoing · supports · Project B/ }).click();
  await expect(dialog(page).getByRole('button', { name: /Backlink · supports · Observation A/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Export or restore the workspace' }).click();
  await page.getByLabel('Theme').selectOption('light');
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'light');
  const saved = await exportBackup(page);
  expect(saved.entries).toHaveLength(2);
  expect(saved.relationships).toHaveLength(1);
  expect(saved.settings.theme).toBe('light');
  for (const invalid of [
    { ...saved, schemaVersion: 99 },
    { ...saved, entries: saved.entries.map(entry => ({ ...entry, metadata: { bad: { nested: true } } })) },
    { ...saved, relationships: [{ ...saved.relationships[0], targetEntryId: 'missing' }] },
  ]) {
    await chooseBackup(page, invalid);
    await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect((await exportBackup(page)).entries).toEqual(saved.entries);
  }
  await page.getByRole('button', { name: 'Reset local workspace' }).click();
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  expect((await exportBackup(page)).relationships).toEqual(saved.relationships);
  await page.getByRole('button', { name: 'Reset local workspace' }).click();
  await dialog(page).getByRole('button', { name: 'Confirm reset' }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect((await exportBackup(page)).entries).toHaveLength(0);
  await chooseBackup(page, saved);
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  expect((await exportBackup(page)).entries).toHaveLength(0);
  await chooseBackup(page, saved);
  await dialog(page).getByRole('button', { name: 'Replace workspace' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await page.reload();
  const restored = await exportBackup(page);
  expect(restored.entries).toEqual(saved.entries);
  expect(restored.relationships).toEqual(saved.relationships);
  expect(restored.settings).toEqual(saved.settings);
  await go(page, '/cortex');
  await row(page, 'Observation A').click();
  await dialog(page).getByRole('button', { name: 'Delete entry' }).click();
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Observation A' })).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Delete entry' }).click();
  await dialog(page).getByRole('button', { name: 'Confirm deletion' }).click();
  await expect(row(page, 'Observation A')).toHaveCount(0);
  await row(page, 'Project B').click();
  await expect(dialog(page).getByText('This entry has no connections yet.')).toBeVisible();
});

test('mobile navigation, focus, persistent sidebar, theme and reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await go(page, '/');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
  await page.getByLabel('Theme').selectOption('system');
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('.app')).toHaveAttribute('data-motion', 'reduced');
  await page.getByRole('checkbox', { name: 'Collapse sidebar', exact: true }).check();
  await page.getByLabel('Reduce motion').check();
  await expect(page.getByLabel('Reduce motion')).toBeEnabled();
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
  await page.reload();
  await expect(page.getByLabel('Reduce motion')).toBeChecked();
  await expect(page.locator('.app')).toHaveAttribute('data-motion', 'reduced');
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await dialog(page).getByRole('link', { name: 'Strategist OS' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Strategist OS');
  await expect(dialog(page)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1366, height: 850 });
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
  await page.getByRole('button', { name: 'Expand sidebar' }).click();
  await expect(page.locator('.app')).not.toHaveClass(/collapsed/);
});

test('Strategist OS experiment template and legacy backup records remain usable', async ({ page }) => {
  await go(page, '/strategist-os');
  await page.getByRole('button', { name: 'New experiment' }).click();
  await expect(dialog(page).getByRole('combobox', { name: 'Entry type' })).toHaveValue('experiment');
  await dialog(page).getByLabel('Reflection').fill('Spacing changes legibility.');
  await dialog(page).getByText('Experiment details', { exact: true }).click();
  await dialog(page).getByLabel('Hypothesis', { exact: true }).fill('More space between lines improves scanning.');
  await dialog(page).getByRole('button', { name: 'Save entry' }).click();
  await page.getByLabel('Filter entries').selectOption('experiment');
  await expect(row(page, 'Spacing changes legibility.')).toBeVisible();
  await go(page, '/settings');
  const backup = await exportBackup(page);
  const original = backup.entries[0];
  const archived = [
    { ...original, id: 'culture', title: 'Field evidence', primaryModule: 'culture-intelligence' as const, type: 'observation' as const, metadata: { 'Observed facts': 'Seen in the archive' } },
    { ...original, id: 'lab', title: 'Legacy experiment', primaryModule: 'laboratory' as const },
    { ...original, id: 'command', title: 'Print proposal', primaryModule: 'command-centre' as const },
    { ...original, id: 'world', title: 'Paper universe', primaryModule: 'worldbuilding' as const },
  ];
  backup.entries.push(...archived);
  backup.relationships.push({ id: 'legacy-link', sourceEntryId: 'culture', targetEntryId: 'world', type: 'references', createdAt: original.createdAt });
  await chooseBackup(page, backup);
  await dialog(page).getByRole('button', { name: 'Replace workspace' }).click();
  await expect(dialog(page)).toHaveCount(0);
  const restored = await exportBackup(page);
  expect(restored.entries).toEqual(expect.arrayContaining(archived));
  expect(restored.relationships).toEqual(backup.relationships);
  await go(page, '/taste-archive');
  await page.getByLabel('Filter entries').selectOption('Culture');
  await row(page, 'Field evidence').click();
  await expect(dialog(page).getByText('Seen in the archive')).toBeVisible();
  await dialog(page).getByRole('button', { name: /Outgoing.*Paper universe/ }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Paper universe' })).toBeVisible();
  await go(page, '/strategist-os');
  await expect(row(page, 'Print proposal')).toBeVisible();
  await page.getByLabel('Filter entries').selectOption('experiment');
  await expect(row(page, 'Legacy experiment')).toBeVisible();
});

test('simultaneous tabs preserve the newer edit and reject a stale save', async ({ page, context }) => {
  await go(page, '/cortex');
  await capture(page, 'Shared draft');
  const other = await context.newPage();
  await go(other, '/cortex');
  await row(other, 'Shared draft').click();
  await dialog(other).getByRole('button', { name: 'Edit entry' }).click();
  await row(page, 'Shared draft').click();
  await dialog(page).getByRole('button', { name: 'Edit entry' }).click();
  await dialog(page).getByLabel('Title (optional)', { exact: true }).fill('Newer draft');
  await dialog(page).getByRole('button', { name: 'Save entry' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await dialog(other).getByLabel('Title (optional)', { exact: true }).fill('Old tab');
  await dialog(other).getByRole('button', { name: 'Save entry' }).click();
  await expect(dialog(other).getByRole('alert')).toContainText('changed in another tab');
  await other.keyboard.press('Escape');
  await expect(row(other, 'Newer draft')).toBeVisible();
});

test('an older malformed record can be backed up and recovered without losing the original', async ({ page }) => {
  await go(page, '/cortex');
  await capture(page, 'Legacy record');
  await go(page, '/settings');
  const clean = await exportBackup(page);
  // The previous version could import an object in a text field. Recreate its persisted shape.
  await page.evaluate(entry => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('creative-ecosystem', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const tx = database.transaction('entries', 'readwrite');
      tx.objectStore('entries').put({ ...entry, metadata: { Category: { invalid: true } } });
      tx.oncomplete = () => { database.close(); resolve(); };
      tx.onabort = () => reject(tx.error);
    };
  }), clean.entries[0]);
  await page.reload();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Some stored records could not be opened');
  expect((await exportBackup(page)).entries[0].metadata.Category).toEqual({ invalid: true });
  await chooseBackup(page, clean);
  await dialog(page).getByRole('button', { name: 'Replace workspace' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await go(page, '/cortex');
  await expect(row(page, 'Legacy record')).toBeVisible();
});

test('blocked browser storage shows a recoverable error and prevents a false save', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', {
    get() { throw new DOMException('Site storage is blocked.', 'SecurityError'); },
  }));
  await page.goto('/');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Allow site storage');
  await expect(page.getByRole('button', { name: 'Quick capture', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
});

test('a failed preference write restores the last saved setting', async ({ page }) => {
  await go(page, '/settings');
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name === 'settings') throw new DOMException('Storage quota exceeded.', 'QuotaExceededError');
      return put.call(this, value, key);
    };
  });
  const checkbox = page.getByRole('checkbox', { name: 'Reduce motion' });
  await checkbox.click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Storage quota exceeded');
  await expect(checkbox).not.toBeChecked();
  expect((await exportBackup(page)).settings.reduceMotion).toBe(false);
});

test('Taste Archive uploads an image locally and exports it after reload', async ({ page }) => {
  await go(page, '/taste-archive');
  await page.getByRole('button', { name: 'New reference', exact: true }).click();
  const upload = dialog(page).getByLabel('Upload image');
  await upload.setInputFiles({ name: 'wrong.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') });
  await expect(dialog(page).getByRole('alert')).toContainText('Choose a JPEG');
  const pixel = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGM4kCDxHwAFVAI4PPIRcgAAAABJRU5ErkJggg==';
  await upload.setInputFiles({ name: 'pixel.png', mimeType: 'image/png', buffer: Buffer.from(pixel, 'base64') });
  await expect(dialog(page).getByRole('img', { name: 'Selected image preview' })).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Save entry' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await go(page, '/taste-archive');
  const image = row(page, 'pixel').getByRole('img', { name: 'pixel' });
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBe(1);
  await go(page, '/settings');
  const backup = await exportBackup(page);
  expect(backup.entries.find(entry => entry.title === 'pixel')?.imageData).toMatch(/^data:image\/webp;base64,/);
});


test('overview capture accepts clipboard images, links and suggested tags', async ({ page }) => {
  await go(page, '/');
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 800;
    const blob = await new Promise<Blob>(resolve => canvas.toBlob(value => resolve(value!), 'image/png'));
    const data = new DataTransfer();
    data.items.add(new File([blob], 'Pasted screenshot.png', { type: blob.type }));
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  });
  const composer = dialog(page);
  const preview = composer.getByRole('img', { name: 'Selected image preview' });
  await expect.poll(() => preview.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBe(1400);
  await composer.getByRole('button', { name: 'Tags', exact: true }).click();
  await composer.getByLabel('Add tags').fill('Editorial');
  await composer.getByLabel('Add tags').press('Enter');
  await composer.getByRole('button', { name: 'Save entry' }).click();
  await expect(composer).toHaveCount(0);
  await expect(page.locator('.desk-card').getByRole('heading', { name: 'Pasted screenshot' })).toBeVisible();
  await expect(page.getByRole('link', { name: /The Cortex.*1 entry/ })).toBeVisible();

  await page.route('https://example.com/cover.png', route => route.fulfill({
    contentType: 'image/png',
    body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGM4kCDxHwAFVAI4PPIRcgAAAABJRU5ErkJggg==', 'base64'),
  }));
  await page.route('**/api/link-preview?*', route => route.fulfill({ json: { title: 'A saved source', image: 'https://example.com/cover.png' } }));
  await page.getByRole('button', { name: /Paste a link/ }).click();
  await composer.getByLabel('Source URL').fill('https://example.com/reference');
  await expect(composer.getByText('example.com', { exact: true })).toBeVisible();
  await expect(composer.getByText('A saved source', { exact: true })).toBeVisible();
  await expect(composer.getByRole('img', { name: 'Source cover' })).toBeVisible();
  await composer.getByRole('button', { name: 'Tags', exact: true }).click();
  await composer.getByLabel('Add tags').fill('edit');
  await composer.getByRole('button', { name: 'editorial', exact: true }).click();
  await composer.getByRole('button', { name: 'Remove tag editorial' }).click();
  await composer.getByRole('button', { name: 'Save entry' }).click();
  await expect(page.locator('.desk-card').first().getByRole('heading', { name: 'A saved source' })).toBeVisible();
  await page.reload();
  await expect(page.locator('.desk-card').getByRole('img', { name: 'Pasted screenshot' })).toBeVisible();
  await expect(page.locator('.desk-card').getByRole('img', { name: 'A saved source' })).toBeVisible();
});
