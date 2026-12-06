
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { parseBackup } from '../src/lib/backup';
import { visualFrames } from '../src/lib/model';

test('visual entries can save, reorder, view and back up multiple storyboard frames', async ({ page, context }) => {
  await page.addInitScript(() => localStorage.setItem('ce_welcome_seen', 'true'));
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 1440, height: 960 });
  const art = await context.newPage();
  await art.setViewportSize({ width: 620, height: 400 });
  const palette = [['#1b1b1b','#f8f6ee','Arrival'],['#3d616d','#ffffff','The signal'],['#eeeae1','#171717','The reveal']];
  const frames = [];
  for (const [index,[bg,fg,title]] of palette.entries()) {
    await art.setContent('<body style="margin:0;padding:24px;background:'+bg+';color:'+fg+'"><div style="font:15px monospace">FRAME / 0'+(index+1)+'</div><div style="margin-top:75px;font:bold 84px Georgia;letter-spacing:-5px">'+title+'</div><div style="width:100%;border-top:1px solid currentColor;margin-top:46px"></div></body>');
    frames.push({ name: 'frame-'+index+'.png', mimeType: 'image/png', buffer: await art.screenshot() });
  }
  await art.close();
  await page.goto('/settings');
  const theme = page.getByRole('combobox', { name: 'Theme', exact: true });
  await theme.selectOption('light');
  await expect(theme).toBeEnabled();
  await page.goto('/taste-archive');
  await page.getByRole('button', { name: 'New reference', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title (optional)', { exact: true }).fill('Storyboard demo');
  await dialog.getByLabel('Reflection').fill('Three frames for an opening sequence.');
  await dialog.getByText('Storyboard', { exact: true }).click();
  await dialog.getByLabel('Add storyboard images').setInputFiles(frames);
  const editFrames = dialog.locator('.storyboard-editor-list img');
  await expect(editFrames).toHaveCount(3);
  const first = await editFrames.nth(0).getAttribute('src');
  const second = await editFrames.nth(1).getAttribute('src');
  await dialog.getByRole('button',{name:'Move frame 2 earlier'}).click();
  await expect(editFrames.nth(0)).toHaveAttribute('src',second!);
  await dialog.getByRole('button',{name:'Save entry'}).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await page.locator('.reference-card').filter({ hasText: 'Storyboard demo' }).click();
  await expect(dialog.locator('.visual-stage img').first()).toHaveAttribute('src',second!);
  const geometry = await dialog.locator('.visual-stage').evaluate(el => ({
    notch: getComputedStyle(el, '::before').clipPath,
    shoulder: getComputedStyle(el.closest('dialog')!.querySelector('.dialog-header > div')!, '::after').maskImage,
    imageFit: getComputedStyle(el.querySelector('img')!).objectFit
  }));
  expect(geometry.notch).toContain('shape(');
  expect(geometry.shoulder).toContain('svg');
  expect(geometry.imageFit).toBe('contain');
  await expect(dialog.getByRole('button',{name:'Edit entry',exact:true})).toBeVisible();
  await page.screenshot({path:path.join(os.tmpdir(),'Creative Ecosystem - Sculpted Visual.png'),animations:'disabled'});
  await dialog.getByRole('button',{name:'Next',exact:true}).click();
  await expect(dialog.locator('.visual-stage img').first()).toHaveAttribute('src',first!);
  await dialog.getByRole('button',{name:/Storyboard 3/}).click();
  await expect(dialog.locator('.storyboard-board li')).toHaveCount(3);
  await page.screenshot({path:path.join(os.tmpdir(),'Creative Ecosystem - Sculpted Storyboard.png'),animations:'disabled'});
  await dialog.getByRole('button',{name:'View frame 2',exact:true}).click();
  await expect(dialog.getByText('Frame 2 of 3')).toBeVisible();
  await dialog.getByRole('button',{name:/Connections 0/}).click();
  await expect(dialog.locator('.relations')).toBeFocused();
  await page.setViewportSize({width:390,height:844});
  expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await page.keyboard.press('Escape');
  await page.goto('/settings');
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button',{name:'Export backup'}).click();
  const backup = parseBackup(JSON.parse(await readFile((await (await downloaded).path())!, 'utf8')));
  const entry = backup.entries.find(item=>item.title==='Storyboard demo');
  expect(visualFrames(entry!).slice(0,2)).toEqual([second,first]);
});
