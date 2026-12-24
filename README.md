# Exosy KodlaVideo

HTML ve JavaScript ile yazılan bir sahneyi kare kare MP4 videoya çevirir. Kurgu programı gerekmez; bir sayıyı değiştirip yeniden render alırsın.

![Örnek sahneden kareler](belgeler/ornek.jpg)

## Kurulum

Node.js 20 ve üstü, [FFmpeg](https://ffmpeg.org/download.html) ve Chrome ya da Edge gerekir.

```bash
git clone https://github.com/Exosy/Exosy-KodlaVideo.git
cd Exosy-KodlaVideo
npm install
```

## Kullanım

```bash
node kodla-video.mjs yeni ilk-videom
```

`videolar/ilk-videom/sahne.html` oluşur. Tarayıcıda açınca oynat düğmesi ve zaman çubuğu gelir. Düzenledikten sonra:

```bash
node kodla-video.mjs kontak videolar/ilk-videom/sahne.html
node kodla-video.mjs render videolar/ilk-videom/sahne.html --cikti ilk-videom.mp4
```

`kontak`, uzun render'dan önce her sahneden bir kareyi tek resimde gösterir. Taşan yazıyı burada yakalamak render'dan sonra yakalamaktan kolay.

| Seçenek | Anlamı |
|---|---|
| `--fps 30` | kare hızı |
| `--bas 2 --son 5` | yalnız bu aralık |
| `--ses muzik.mp3` | kendi ses dosyan |
| `--sessiz` | ses ekleme |
| `--crf 20` | kalite, sayı büyüdükçe dosya küçülür (varsayılan 16) |

## Nasıl çalışır

Sahne, zamanı alıp o anın görüntüsünü çizen bir fonksiyondur:

```js
{
  ad: 'giris', sure: 2.5,
  ciz(ctx, s) {
    const p = EASE.cikis(aralik(s.y, 0.2, 0.8));
    yazi(ctx, 'Merhaba', 220, 560, { boyut: 110, opak: p });
  },
}
```

Render sırasında sayfa her kare için tek tek sürülür, bu yüzden bilgisayar yavaş olsa da videoda takılma olmaz. Aynı kod her zaman aynı videoyu verir; `Math.random` kullanılırsa render başlamaz, yerine şablondaki `rastgele()` var.

Dikey video için `AYAR` içinde `W: 1080, H: 1920` yaz.

Kendi sayfanı kullanmak istersen sayfada şunlar olsun:

```js
window.__duration = 8;             // saniye
window.__size = { w: 1920, h: 1080 };
window.__setTime = t => { ... };   // t anını çiz
window.__hazir = Promise.resolve();
```

Three.js kullanıyorsan `preserveDrawingBuffer: true` ver, yoksa kareler siyah çıkabilir.

Testler: `npm test`

Lisans: MIT
