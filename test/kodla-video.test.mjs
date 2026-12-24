import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { statikKontrol } from '../motor/kontrol.mjs';
import { argumanlar } from '../motor/ortak.mjs';

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const calistir = (cwd, ...a) => spawnSync(process.execPath, [path.join(KOK, 'kodla-video.mjs'), ...a], { cwd, encoding: 'utf8' });

test('şablon statik kontrolden hatasız geçer', () => {
  const { hata } = statikKontrol(fs.readFileSync(path.join(KOK, 'sablon', 'sahne.html'), 'utf8'));
  assert.deepEqual(hata, []);
});

test('Math.random ve eksik sözleşme yakalanır', () => {
  const { hata } = statikKontrol('<script>const x = Math.random();</script>');
  assert.ok(hata.some(h => h.includes('Math.random')));
  assert.ok(hata.some(h => h.includes('__setTime')));
  assert.ok(hata.some(h => h.includes('__duration')));
});

test('yorumdaki Math.random hata sayılmaz', () => {
  const { hata } = statikKontrol('<script>// Math.random() yasak\nwindow.__setTime = t => t; window.__duration = 1;</script>');
  assert.deepEqual(hata, []);
});

test('argümanlar değerli ve değersiz bayrakları ayırır', () => {
  assert.deepEqual(argumanlar(['a.html', '--fps', '30', '--sessiz']), { _: ['a.html'], fps: '30', sessiz: true });
});

test('yeni: sahne oluşturur, ikinci seferde üzerine yazmaz, kötü adı reddeder', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'kv-'));
  try {
    assert.equal(calistir(d, 'yeni', 'deneme').status, 0);
    assert.ok(fs.existsSync(path.join(d, 'videolar', 'deneme', 'sahne.html')));
    assert.equal(calistir(d, 'yeni', 'deneme').status, 1);
    assert.equal(calistir(d, 'yeni', '../kacak').status, 2);
    assert.equal(calistir(d, 'yeni', '..').status, 2);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
