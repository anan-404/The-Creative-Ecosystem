
import { test, expect } from '@playwright/test';
import path from 'node:path';
import os from 'node:os';
import { activeModules } from '../src/lib/model';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ce_welcome_seen', 'true'));
});

test('every active room has the monochrome workbench and fits a narrow screen', async ({ page }) => {
  await page.goto('/settings');
  const theme = page.getByRole('combobox', { name: 'Theme', exact: true });
  await expect(theme).toBeEnabled();
  await theme.selectOption('light');
  await expect(theme).toBeEnabled();
  for (const destination of ['/', ...activeModules.map(module => '/' + module.id), '/direction-studio', '/settings']) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    expect((await page.goto(destination))?.status()).toBe(200);
    await expect(page.getByRole('button', { name: 'Quick capture' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Quick capture' })).toHaveCSS('background-color', 'rgb(61, 97, 109)');
    const surface = page.locator('.room-bench, .quick-bar, .direction-form, .settings-grid > section').first();
    await expect(surface).toBeVisible();
    await expect(surface).not.toHaveCSS('box-shadow', 'none');
    await expect(page.locator('.app')).toHaveCSS('background-color','rgb(235, 235, 235)');
    if (destination === '/direction-studio' || destination === '/taste-archive') {
      await page.screenshot({ path: path.join(os.tmpdir(), destination === '/direction-studio' ? 'Creative Ecosystem - Direction Studio.png' : 'Creative Ecosystem - Taste Archive.png'), animations: 'disabled' });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
});

test('panel toggle gives the workspace more room, stays focused and remembers its setting', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/taste-archive');
  const close = page.getByRole('button', { name: 'Collapse sidebar', exact: true });
  await expect(close).toHaveAttribute('aria-disabled','false');
  await expect(close).toHaveAttribute('aria-expanded','true');
  const workspace = page.locator('#workspace');
  const before = (await workspace.boundingBox())!.width;
  await close.focus();
  await page.keyboard.press('Enter');
  const open = page.getByRole('button', { name: 'Expand sidebar', exact: true });
  await expect(open).toHaveAttribute('aria-expanded','false');
  await expect(open).toBeFocused();
  await expect(open).toHaveAttribute('aria-disabled','false');
  await expect(page.locator('#workspace-sidebar')).toHaveAttribute('inert','');
  expect((await workspace.boundingBox())!.width).toBeGreaterThan(before + 170);
  await page.reload();
  await expect(open).toHaveAttribute('aria-disabled','false');
  await open.click();
  await expect(close).toHaveAttribute('aria-expanded','true');
  await expect(page.getByRole('navigation', { name: 'Workspace', exact: true })).toBeVisible();
});
