import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('native pixels, clipping, reverse paint order and idle texture caching', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.waitForFunction(() => !!window.fieldwork);
  test.skip(!await page.evaluate(() => window.fieldwork.nativeAvailable), 'Native API unavailable.');
  await page.waitForTimeout(3800);
  expect(await page.evaluate(() => window.fieldwork.surfaces.every(s => s.active))).toBe(true);
  await page.locator('#notes').scrollIntoViewIfNeeded();
  const readStamp = () => page.evaluate(() => {
    const s = window.fieldwork.surfaces.find(s => s.kind === '2d')!;
    const stamp = document.querySelector<HTMLElement>('#sheet-stamp')!;
    const matrix = s.canvas.getElementTransform(stamp);
    const point = matrix.transformPoint(new DOMPoint(stamp.offsetWidth * .8, stamp.offsetHeight * .5));
    return Array.from(s.canvas.getContext('2d')!.getImageData(Math.round(point.x / point.w * s.size.scaleX), Math.round(point.y / point.w * s.size.scaleY), 1, 1).data);
  });
  await expect.poll(async () => (await readStamp())[1]).toBeLessThan(150);
  const stampPixel = await readStamp();
  expect(stampPixel[0]).toBeGreaterThan(200);
  expect(stampPixel[1]).toBeLessThan(150);
  await page.getByRole('button', { name: /move the field sheet stamp/i }).click();
  await page.getByRole('button', { name: /move the field sheet stamp/i }).click();
  await page.getByRole('button', { name: 'Inspect a detail' }).click();
  const clippedHit = () => page.evaluate(() => {
    const s = window.fieldwork.surfaces.find(s => s.kind === '2d')!;
    const stamp = document.querySelector<HTMLElement>('#sheet-stamp')!;
    const matrix = s.canvas.getElementTransform(stamp);
    const p = matrix.transformPoint(new DOMPoint(stamp.offsetWidth / 2, stamp.offsetHeight * .9));
    const rect = s.canvas.getBoundingClientRect();
    return document.elementFromPoint(rect.left + p.x / p.w, rect.top + p.y / p.w)?.closest('button')?.dataset.action;
  });
  await expect.poll(clippedHit).not.toBe('stamp');
  await page.getByRole('button', { name: /move the field sheet stamp/i }).click();
  const order = await page.evaluate(() => new Promise<string[]>(resolve => {
    const inner = document.querySelector<HTMLCanvasElement>('#weather-canvas')!;
    const outer = window.fieldwork.surfaces.find(s => s.kind === '2d')!.canvas;
    const calls: string[] = [];
    inner.addEventListener('paint', () => calls.push('inner'), { once: true });
    outer.addEventListener('paint', () => { calls.push('outer'); resolve(calls) }, { once: true });
    document.querySelector('#weather-value')!.textContent = '71% LIGHT';
  }));
  expect(order).toEqual(['inner', 'outer']);
  await page.locator('#studio').scrollIntoViewIfNeeded();
  await page.waitForTimeout(120);
  const uploads = await page.evaluate(() => window.fieldwork.diagnostics.get('webgl')!.uploads);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.fieldwork.diagnostics.get('webgl')!.uploads)).toBe(uploads);
  await page.screenshot({ path: 'test-results/fieldwork-desktop.png', fullPage: true });
});

test('native mobile, accessibility, exact device pixels and PNG export', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4178/');
  await page.waitForFunction(() => !!window.fieldwork);
  test.skip(!await page.evaluate(() => window.fieldwork.nativeAvailable), 'Native API unavailable.');
  await expect(page.locator('#motion-toggle')).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await page.locator('#light').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Save these conditions' }).click();
  await page.locator('#keep').scrollIntoViewIfNeeded();
  const name = page.getByLabel('This one belongs to');
  await name.fill('Made from live HTML');
  await name.focus();
  await page.keyboard.press('End');
  await page.keyboard.type('!');
  await expect(name).toHaveValue('Made from live HTML!');
  const download = page.waitForEvent('download');
  await page.locator('#download').click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('fieldwork-postcard.png');
  await file.saveAs('test-results/fieldwork-postcard.png');
  const ratio = await page.evaluate(() => {
    const s = window.fieldwork.surfaces.find(s => s.kind === '2d')!;
    return s.size;
  });
  const reported = await page.evaluate(() => new Promise<{ width: number; height: number }>(resolve => {
    const canvas = document.querySelector<HTMLCanvasElement>('#field-canvas')!;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const box = entry.devicePixelContentBoxSize[0]!;
      observer.disconnect();
      resolve({ width: box.inlineSize, height: box.blockSize });
    });
    observer.observe(canvas, { box: 'device-pixel-content-box' });
  }));
  expect(ratio.width).toBe(reported.width);
  expect(ratio.height).toBe(reported.height);
  await page.screenshot({ path: 'test-results/fieldwork-native-mobile.png', fullPage: true });
  await context.close();
});

test('missing API and forced colors use the same visible, interactive DOM', async ({ page }) => {
  await page.addInitScript(() => { Reflect.deleteProperty(HTMLCanvasElement.prototype, 'requestPaint') });
  await page.goto('/');
  await page.waitForFunction(() => !!window.fieldwork);
  expect(await page.evaluate(() => window.fieldwork.nativeAvailable)).toBe(false);
  await page.getByRole('button', { name: 'Ginkgo', exact: true }).click();
  await expect(page.locator('[data-specimen=name]')).toHaveText('Ginkgo');
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await expect(page.getByLabel('Sunlight', { exact: true })).toBeVisible();
  await page.getByLabel('This one belongs to').fill('No special API needed');
  expect(await page.evaluate(() => window.fieldwork.surfaces.every(s => !s.active))).toBe(true);
});
