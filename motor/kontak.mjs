// KONTAK SAYFASI: final render'dan önce her sahneden ve her geçişin ortasından kare.
// Kullanım:
//   node kontak.mjs sahne.html [--cikti kontak.png] [--anlar 0,15,30] [--sutun 4] [--genislik 480]
// --anlar verilmezse: her sahnenin ortası + her sahne sınırı (geçiş anı) + ilk ve son kare.
// Çıktıyı aç ve kendi gözünle incele: taşan yazı, çakışma, okunmayan metin, güvenli alan.
import path from 'node:path';
import { argumanlar, tarayiciAc, sahneAc, kareAl } from './ortak.mjs';

const a = argumanlar();
const html = a._[0];
if (!html) { console.log('Kullanım: node kontak.mjs sahne.html [--cikti kontak.png] [--anlar 0,5,10]'); process.exit(2); }
const cikti = path.resolve(a.cikti || html.replace(/\.html?$/i, '') + '-kontak.png');

const browser = await tarayiciAc();
const { page, bilgi, hatalar } = await sahneAc(browser, html, a.param ? '&' + a.param : '');
const D = bilgi.sure, eps = 1 / bilgi.fps;

let anlar = [];
if (a.anlar) anlar = String(a.anlar).split(',').map(s => ({ t: +s, not: '' }));
else {
  anlar.push({ t: 0, not: 'ilk kare (kapak)' });
  for (const [i, s] of (bilgi.sahneler || []).entries()) {
    anlar.push({ t: (s.bas + s.son) / 2, not: s.ad });
    if (i > 0) anlar.push({ t: s.bas, not: 'geçiş > ' + s.ad });
  }
  anlar.push({ t: D - eps, not: 'son kare' });
  if (!bilgi.sahneler) for (let k = 1; k < 8; k++) anlar.push({ t: D * k / 8, not: '' });
}
anlar = anlar.filter(x => x.t >= 0 && x.t <= D).sort((x, y) => x.t - y.t);

const kareler = [];
for (const x of anlar) kareler.push({ ...x, b64: (await kareAl(page, x.t, a.yakala || bilgi.yakala)).toString('base64') });

const sutun = +(a.sutun || (bilgi.size.h > bilgi.size.w ? 6 : 4));
const gw = +(a.genislik || (bilgi.size.h > bilgi.size.w ? 300 : 480));
const gh = Math.round(gw * bilgi.size.h / bilgi.size.w);
const sayfa = await browser.newPage({ viewport: { width: sutun * (gw + 16) + 16, height: 400 } });
await sayfa.setContent(`<html><body style="margin:0;padding:8px;background:#222;font:600 14px system-ui;color:#eee">
<div style="padding:4px 8px 10px">${path.basename(html)} | ${bilgi.size.w}x${bilgi.size.h} | ${bilgi.fps} fps | ${D.toFixed(2)} sn</div>
<div style="display:grid;grid-template-columns:repeat(${sutun},${gw}px);gap:16px;padding:0 8px">
${kareler.map(k => `<figure style="margin:0"><img src="data:image/png;base64,${k.b64}" style="width:${gw}px;height:${gh}px;display:block;outline:1px solid #555">
<figcaption style="padding-top:4px">${k.t.toFixed(2)} sn | kare ${Math.round(k.t * bilgi.fps)} <span style="color:#aaa">${k.not}</span></figcaption></figure>`).join('')}
</div></body></html>`);
await sayfa.screenshot({ path: cikti, fullPage: true });
await browser.close();
console.log('Kontak sayfası: ' + cikti + `  (${kareler.length} kare)`);
if (hatalar.length) { console.log('Sayfa hataları:\n  ' + hatalar.join('\n  ')); process.exit(1); }
