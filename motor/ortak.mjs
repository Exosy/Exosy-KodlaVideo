// Ortak: tarayıcıyı aç, sahneyi render modunda yükle, hazır olmasını bekle.
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

export function argumanlar(argv = process.argv.slice(2)) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2), n = argv[i + 1];
      if (n === undefined || n.startsWith('--')) o[k] = true; else { o[k] = n; i++; }
    } else o._.push(a);
  }
  return o;
}

export async function tarayiciAc() {
  for (const channel of ['chrome', 'msedge', undefined]) {
    try {
      return await chromium.launch({
        channel, headless: true,
        args: ['--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader'],
      });
    } catch (e) { if (channel === undefined) throw e; }
  }
}

export async function sahneAc(browser, htmlYolu, ek = '') {
  const tam = path.resolve(htmlYolu);
  if (!fs.existsSync(tam)) throw new Error('Dosya yok: ' + tam);
  const url = pathToFileURL(tam).href + '?render=1' + ek;
  // önce boyutu öğrenmek için geçici sayfa
  const on = await browser.newPage();
  await on.goto(url, { waitUntil: 'load' });
  await on.waitForFunction(() => window.__hazir !== undefined, null, { timeout: 30000 });
  const size = await on.evaluate(() => window.__size || { w: innerWidth, h: innerHeight });
  await on.close();
  const ctx = await browser.newContext({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const hatalar = [];
  page.on('pageerror', e => hatalar.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') hatalar.push(m.text()); });
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => window.__hazir);
  const bilgi = await page.evaluate(() => ({
    sure: window.__duration, fps: window.__fps || 60, size: window.__size || { w: innerWidth, h: innerHeight },
    sahneler: window.__sahneler || null, ses: typeof window.__renderAudio === 'function', yakala: window.__yakala || 'sayfa',
  }));
  if (!(bilgi.sure > 0)) throw new Error('window.__duration yok ya da 0 - render sözleşmesi eksik.');
  return { page, bilgi, hatalar };
}

export async function kareAl(page, t, yakala = 'sayfa') {
  await page.evaluate(async t => { await window.__setTime(t); }, t);
  if (yakala === 'tuval') {
    const b64 = await page.evaluate(() => (document.querySelector('canvas#sahne') || document.querySelector('canvas')).toDataURL('image/png').split(',')[1]);
    return Buffer.from(b64, 'base64');
  }
  return await page.screenshot({ type: 'png', animations: 'disabled', caret: 'hide' });
}
