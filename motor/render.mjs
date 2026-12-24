// KARE KARE RENDER: headless Chrome > PNG (bellekte) > FFmpeg > MP4.
// Kullanım:
//   node render.mjs sahne.html [--cikti video.mp4] [--ses ses.mp3] [--sessiz] [--fps 60]
//                              [--yakala sayfa|tuval] [--crf 16] [--bas 0] [--son <sn>] [--konusma] [--zorla]
// Ses: --ses verilmezse sayfadaki window.__renderAudio() (Web Audio sentezi) kullanılır.
// Önce sahne kontrolü, sonra render, sonra video kontrolü (ses-görüntü senkronu, seviye).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { argumanlar, tarayiciAc, sahneAc, kareAl } from './ortak.mjs';
import { statikKontrol, medyaKontrol, raporla } from './kontrol.mjs';

const a = argumanlar();
const html = a._[0];
if (!html) { console.log('Kullanım: node render.mjs sahne.html [--cikti video.mp4] [--ses dosya] [--sessiz] [--fps 60] [--yakala sayfa|tuval]'); process.exit(2); }
const cikti = path.resolve(a.cikti || html.replace(/\.html?$/i, '') + '.mp4');

if (!raporla('statik', statikKontrol(fs.readFileSync(html, 'utf8'))) && !a.zorla) {
  console.log('Sahne kontrolü geçmedi. Düzelt ya da bilerek --zorla ver.'); process.exit(1);
}

const browser = await tarayiciAc();
const { page, bilgi, hatalar } = await sahneAc(browser, html, a.param ? '&' + a.param : '');
const fps = +(a.fps || bilgi.fps), bas = +(a.bas || 0), son = +(a.son || bilgi.sure);
const sure = son - bas, N = Math.round(sure * fps);
console.log(`\nRender: ${bilgi.size.w}x${bilgi.size.h}, ${fps} fps, ${sure.toFixed(2)} sn, ${N} kare > ${cikti}`);

// Ses hazırlığı
let sesDosyasi = null;
const gecici = fs.mkdtempSync(path.join(os.tmpdir(), 'kodla-video-'));
if (a.ses) {
  sesDosyasi = path.resolve(a.ses);
  // Ses dosyası filmin TAMAMI olmalı; --bas kadar ileri sarılır.
  // Bölüm miksi (0'dan başlayan) verilirse yanlış ses girer ve kısa kalır. Süre yetmezse dur.
  const { execFileSync } = await import('node:child_process');
  const sesSure = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', sesDosyasi]).toString().trim();
  if (sesSure + 0.5 < son) { console.error(`Ses dosyası ${sesSure.toFixed(1)} sn, render ${son} sn'ye kadar istiyor. Ses filmin tamamı olmalı (0'dan), --bas ile ileri sarılır.`); process.exit(1); }
}
else if (!a.sessiz && bilgi.ses) {
  const b64 = await page.evaluate(() => window.__renderAudio());
  if (b64) { sesDosyasi = path.join(gecici, 'ses.wav'); fs.writeFileSync(sesDosyasi, Buffer.from(b64, 'base64')); console.log('Ses: Web Audio sentezi (OfflineAudioContext)'); }
}

const ff = ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-'];
if (sesDosyasi) ff.push('-ss', String(bas), '-i', sesDosyasi);
ff.push('-map', '0:v');
if (sesDosyasi) ff.push('-map', '1:a', '-af', 'apad', '-c:a', 'aac', '-b:a', '192k');
ff.push('-t', (N / fps).toFixed(6), '-c:v', 'libx264', '-preset', 'slow', '-crf', String(a.crf || 16),
  '-pix_fmt', 'yuv420p', '-r', String(fps), '-movflags', '+faststart', cikti);
const ffmpeg = spawn('ffmpeg', ff, { stdio: ['pipe', 'inherit', 'inherit'] });
const bitti = new Promise((ok, red) => ffmpeg.on('close', k => k === 0 ? ok() : red(new Error('ffmpeg çıkış kodu ' + k))));

const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const png = await kareAl(page, bas + i / fps, a.yakala || bilgi.yakala);
  if (!ffmpeg.stdin.write(png)) await new Promise(r => ffmpeg.stdin.once('drain', r));
  if (i % Math.max(1, Math.round(fps * 2)) === 0 || i === N - 1) {
    const g = (Date.now() - t0) / 1000;
    process.stdout.write(`\r  ${i + 1}/${N} kare  (${((i + 1) / g).toFixed(1)} kare/sn)   `);
  }
}
ffmpeg.stdin.end();
await bitti;
await browser.close();
fs.rmSync(gecici, { recursive: true, force: true });
console.log(`\nBitti: ${cikti}  (${((Date.now() - t0) / 1000).toFixed(1)} sn)`);
if (hatalar.length) console.log('Sayfa hataları:\n  ' + hatalar.join('\n  '));

const ok = raporla('medya', medyaKontrol(cikti, { konusma: !!a.konusma, fps }));
process.exit(ok ? 0 : 1);
