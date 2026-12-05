import { readFile } from 'node:fs/promises';
import { test, expect, type Page } from '@playwright/test';
import type { Backup } from '../src/lib/model';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/2ioAAAAASUVORK5CYII=', 'base64');
async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('button', { name: 'Quick capture', exact: true })).toBeEnabled();
}
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ce_welcome_seen', 'true'));
});
test('direction studio compares real archive uploads and persists a decision and both links in the V1 backup', async ({ page }) => {
  await open(page, '/taste-archive');
  for (const title of ['Type specimen', 'Editorial layout']) {
    await page.getByRole('button', { name: 'New reference', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Upload image').setInputFiles({ name: 'reference.png', mimeType: 'image/png', buffer: png });
    await expect(dialog.getByRole('img', { name: 'Selected image preview' })).toBeVisible();
    await dialog.getByLabel('Title (optional)', { exact: true }).fill(title);
    await dialog.getByRole('button', { name: /^Save/ }).click();
    await expect(dialog).toHaveCount(0);
  }
  await page.getByRole('link', { name: /Compare in Direction Studio/ }).click();
  await expect(page.getByRole('heading', { name: 'Direction Studio.' })).toBeVisible();
  await page.getByRole('button', { name: 'Use this brief' }).click();
  await page.getByLabel('Board title', { exact: true }).fill('Creative Ecosystem direction');
  await page.getByRole('combobox', { name: 'Reference for A', exact: true }).selectOption({ label: 'Type specimen' });
  await page.getByRole('combobox', { name: 'Reference for B', exact: true }).selectOption({ label: 'Editorial layout' });
  await expect(page.locator('.direction-reference img')).toHaveCount(2);
  await page.locator('.direction-lane').first().getByRole('button', { name: 'Inspect image' }).click();
  const dialog = page.getByRole('dialog', { name: 'Type specimen' });
  await expect(dialog.getByRole('img', { name: 'Type specimen' })).toBeVisible();
  await dialog.getByRole('button', { name: '2×', exact: true }).click();
  await expect(dialog.getByRole('button', { name: '2×', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Chosen direction', exact: true }).selectOption('B');
  await page.getByLabel('Why this direction?', { exact: true }).fill('The images are easier to compare when the typography recedes.');
  await page.getByLabel('Next move', { exact: true }).fill('Sketch a quieter comparison grid.');
  await page.getByRole('button', { name: 'Save board', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Direction board saved');
  await page.reload();
  await page.getByRole('button', { name: 'Creative Ecosystem direction', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Chosen direction', exact: true })).toHaveValue('B');
  await expect(page.getByLabel('Next move')).toHaveValue('Sketch a quieter comparison grid.');
  await expect(page.getByRole('combobox', { name: 'Reference for A', exact: true }).locator('option:checked')).toHaveText('Type specimen');
  await expect(page.getByRole('combobox', { name: 'Reference for B', exact: true }).locator('option:checked')).toHaveText('Editorial layout');
  await open(page, '/settings');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  const file = await (await download).path();
  const backup: Backup = JSON.parse(await readFile(file!, 'utf8'));
  const board = backup.entries.find(entry => entry.title === 'Creative Ecosystem direction');
  expect(backup.schemaVersion).toBe(1);
  expect(board?.metadata.Decision).toBe('B');
  expect(backup.relationships.filter(edge => edge.sourceEntryId === board?.id && edge.type === 'references')).toHaveLength(2);
  expect(backup.entries.filter(entry => entry.imageData)).toHaveLength(2);
});

test('mobile board and product brief are readable without overflowing the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await open(page, '/direction-studio');
  const lanes = await page.locator('.direction-lane').evaluateAll(nodes => nodes.map(e => e.getBoundingClientRect().top));
  expect(lanes[1]).toBeGreaterThan(lanes[0]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'Product brief', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'From reference to direction' })).toContainText('First success test');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Product brief', exact: true })).toBeFocused();
});

test('desktop direction studio presents both lanes and leaves the original archive reachable', async ({ page }) => {
  await open(page, '/taste-archive');
  await page.getByRole('link', { name: /Compare in Direction Studio/ }).click();
  const lanes = await page.locator('.direction-lane').evaluateAll(nodes => nodes.map(e => e.getBoundingClientRect().top));
  expect(Math.abs(lanes[0] - lanes[1])).toBeLessThan(2);
  if (process.env.CE_CAPTURE_PREVIEW) await page.screenshot({ path: '.local/direction-studio-preview.png', fullPage: true });
  await page.getByRole('link', { name: /Collect/ }).click();
  await expect(page.getByRole('heading', { name: /The Taste Archive/ })).toBeVisible();
});

