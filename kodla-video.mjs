#!/usr/bin/env node
// Tek giriş noktası:
//   node kodla-video.mjs yeni    benim-videom        > videolar/benim-videom/sahne.html
//   node kodla-video.mjs kontak  videolar/x/sahne.html
//   node kodla-video.mjs render  videolar/x/sahne.html [--cikti x.mp4]
//   node kodla-video.mjs kontrol sahne.html | video.mp4
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const KOK = path.dirname(fileURLToPath(import.meta.url));
const [komut, ...kalan] = process.argv.slice(2);
const BETIK = { render: 'render.mjs', kontak: 'kontak.mjs', kontrol: 'kontrol.mjs' };

if (komut === 'yeni') {
  const ad = kalan[0];
  if (!ad || /[\\/:*?"<>|]|^\.+$/.test(ad)) {
    console.error('Kullanım: node kodla-video.mjs yeni <ad>   (adda / \\ : * ? " < > | olmasın)');
    process.exit(2);
  }
  const hedef = path.join(process.cwd(), 'videolar', ad, 'sahne.html');
  if (fs.existsSync(hedef)) { console.error('Zaten var, üzerine yazmadım: ' + hedef); process.exit(1); }
  fs.mkdirSync(path.dirname(hedef), { recursive: true });
  fs.copyFileSync(path.join(KOK, 'sablon', 'sahne.html'), hedef);
  console.log('Hazır: ' + hedef + '\nTarayıcıda aç, düzenle, sonra: node kodla-video.mjs kontak ' + path.relative(process.cwd(), hedef));
} else if (BETIK[komut]) {
  const r = spawnSync(process.execPath, [path.join(KOK, 'motor', BETIK[komut]), ...kalan], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
} else {
  console.log('Komutlar: yeni <ad> | kontak <sahne.html> | render <sahne.html> | kontrol <sahne.html ya da video.mp4>');
  process.exit(komut ? 2 : 0);
}
