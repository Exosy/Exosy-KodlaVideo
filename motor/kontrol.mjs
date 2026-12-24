// Kontroller: sahne dosyası render'dan önce, video render'dan sonra denetlenir.
// Kullanım:
//   node kontrol.mjs sahne.html            > statik kontrol (render sözleşmesi + yasaklar)
//   node kontrol.mjs video.mp4 [--konusma] > medya kontrolü (ses-görüntü senkronu, ses seviyesi)
// Çıkış kodu 1 = kontrol geçmedi.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

function yorumlariSil(kod) {
  return kod.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');
}
function hexTon(hex) {
  let h = hex.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join('');
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d === 0) return { ton: 0, doy: 0 };
  let ton = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  ton = (ton * 60 + 360) % 360; const l = (mx + mn) / 2;
  return { ton, doy: d / (1 - Math.abs(2 * l - 1)) };
}

export function statikKontrol(html) {
  const hata = [], uyari = [], kod = yorumlariSil(html);
  // render sözleşmesi
  if (/Math\.random\s*\(/.test(kod)) hata.push('Math.random kullanılmış: tohumlu üreteç (mulberry32) şart.');
  if (!/__setTime/.test(kod)) hata.push('window.__setTime(t) yok: kare kare sürülemez.');
  if (!/__duration/.test(kod)) hata.push('window.__duration yok.');
  if (/requestAnimationFrame/.test(kod) && !/__setTime/.test(kod)) hata.push('Animasyon rAF döngüsüne bağlı, t fonksiyonu değil.');
  if (/(Date\.now|performance\.now)\s*\(/.test(kod)) uyari.push('Date.now/performance.now var: görsel durum duvar saatine bağlanmasın, yalnız t.');
  if (/WebGLRenderer/.test(kod) && !/preserveDrawingBuffer\s*:\s*true/.test(kod)) hata.push('Three.js: preserveDrawingBuffer: true yok > render kareleri siyah çıkabilir.');
  // Görünüm yasakları
  if (/elastic|bounce/i.test(kod)) uyari.push('Elastik/zıplayan easing izi var: easing işe göre seçilir.');
  if (/lens.?flare|chromatic|rgb.?shift|glitch/i.test(kod)) uyari.push('Lens flare / RGB kayması / glitch izi var: anlamı yoksa çıkar.');
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(kod)) uyari.push('Emoji var: yasak listesinde.');
  const gradSatirlari = kod.split('\n').filter(s => /gradient|addColorStop/i.test(s)).join('\n');
  const mor = (gradSatirlari.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) || []).filter(h => { const { ton, doy } = hexTon(h); return ton >= 230 && ton <= 300 && doy > 0.35; });
  if (mor.length) uyari.push('Gradyanda mor/mavi-mor ton var (' + [...new Set(mor)].join(', ') + '): şablon gradyan yasak.');
  const aileler = new Set();
  for (const m of html.matchAll(/family=([^&:"']+)/g)) aileler.add(decodeURIComponent(m[1]).replace(/\+/g, ' '));
  if (aileler.size > 2) uyari.push(`Yazı tipi ailesi ${aileler.size} (${[...aileler].join(', ')}): en fazla 2.`);
  return { hata, uyari };
}

function ffprobe(dosya) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,duration,r_frame_rate,nb_frames:format=duration', '-of', 'json', dosya], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('ffprobe: ' + r.stderr);
  return JSON.parse(r.stdout);
}
function sesSeviyesi(dosya) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', dosya, '-filter_complex', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' });
  const s = r.stderr || '', ozet = s.slice(s.lastIndexOf('Summary:'));
  const I = ozet.match(/I:\s*(-?[\d.]+|-inf)\s*LUFS/), P = ozet.match(/Peak:\s*(-?[\d.]+|-inf)\s*dBFS/);
  return { lufs: I ? parseFloat(I[1]) : null, tepe: P ? parseFloat(P[1]) : null };
}

export function medyaKontrol(dosya, { konusma = false, fps } = {}) {
  const hata = [], uyari = [], bilgi = {};
  const p = ffprobe(dosya);
  const v = p.streams.find(s => s.codec_type === 'video'), a = p.streams.find(s => s.codec_type === 'audio');
  if (!v) { hata.push('Video akışı yok.'); return { hata, uyari, bilgi }; }
  const [n, d] = v.r_frame_rate.split('/').map(Number); const kfps = fps || n / d;
  bilgi.fps = +(n / d).toFixed(3); bilgi.videoSure = +v.duration; bilgi.kare = +v.nb_frames;
  if (a) {
    bilgi.sesSure = +a.duration;
    const fark = Math.abs(bilgi.videoSure - bilgi.sesSure), esik = Math.max(1 / kfps, 0.05); // AAC ön dolgusu ~21-46 ms
    bilgi.senkronFark = +fark.toFixed(4);
    if (fark > esik) hata.push(`Ses-görüntü süresi farkı ${fark.toFixed(3)} sn > eşik ${esik.toFixed(3)} sn: birleştirme reddedildi.`);
    const { lufs, tepe } = sesSeviyesi(dosya); bilgi.lufs = lufs; bilgi.tepe = tepe;
    if (tepe !== null && tepe > 0) hata.push(`Ses kırpılıyor: tepe ${tepe} dBFS.`);
    else if (tepe !== null && tepe > -1) uyari.push(`Tepe ${tepe} dBFS (hedef en fazla -1).`);
    if (konusma && lufs !== null && (lufs < -16 || lufs > -12)) uyari.push(`Konuşma ${lufs} LUFS (hedef -14 ±2).`);
  } else uyari.push('Ses akışı yok.');
  return { hata, uyari, bilgi };
}

export function raporla(baslik, { hata, uyari, bilgi }) {
  console.log(`\n== Kontrol: ${baslik} ==`);
  if (bilgi && Object.keys(bilgi).length) console.log('  ' + JSON.stringify(bilgi));
  for (const u of uyari) console.log('  UYARI  ' + u);
  for (const h of hata) console.log('  HATA   ' + h);
  console.log(hata.length ? '  SONUÇ: GEÇMEDİ' : '  SONUÇ: geçti');
  return hata.length === 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dosya = process.argv[2];
  if (!dosya) { console.log('Kullanım: node kontrol.mjs <sahne.html | video.mp4> [--konusma]'); process.exit(2); }
  const ok = /\.html?$/i.test(dosya)
    ? raporla('statik ' + dosya, statikKontrol(fs.readFileSync(dosya, 'utf8')))
    : raporla('medya ' + dosya, medyaKontrol(dosya, { konusma: process.argv.includes('--konusma') }));
  process.exit(ok ? 0 : 1);
}
