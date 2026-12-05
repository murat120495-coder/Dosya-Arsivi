# Dosya Arşivi

Belgelerinizi bilgisayarınızda düzenli, aranabilir ve isterseniz şifreli tutan bir arşiv programı. Windows için hazır kurulum dosyası vardır. Program internet bağlantısı istemez ve dosyalarınızı hiçbir yere göndermez.

![Ana sayfa](docs/1-ana-sayfa.png)

## İndirme ve kurulum

1. [Sürümler](../../releases/latest) sayfasından **Dosya-Arsivi-Kurulum-1.2.0.exe** dosyasını indirin.
2. Dosyayı çift tıklayıp kurun. Yönetici izni gerekmez; masaüstüne ve Başlat menüsüne kısayol eklenir.
3. Windows "Bilgisayarınız korundu" uyarısı verirse **Ek bilgi**ye, sonra **Yine de çalıştır**a basın. Bu uyarı, kurulum dosyası dijital olarak imzalı olmadığı için çıkar.

Yeni bir sürümü eskisinin üzerine kurabilirsiniz. Dosyalarınız, şifreleriniz ve ayarlarınız korunur.

## Neler yapar

- **Bölümler ve klasörler:** Önemli Dosyalar, Evraklar, İK Dosyaları gibi bölümler ve içlerinde klasörler. Hepsi bilgisayarınızda gerçek klasörlerdir.
- **Sürükle-bırak:** Masaüstünden ya da Dosya Gezgini'nden bir klasörün üstüne bıraktığınız dosya oraya taşınır. "Geri al" ile eski yerine döner.
- **Arama:** Dosya adına, kişiye, etikete, evrak numarasına ve nota göre.
- **Önizleme:** PDF, resim, Word ve Excel dosyaları programın içinde açılır.
- **Belge tarama:** Kamerayla tarama, kenarları otomatik kırpma, birden çok sayfayı tek PDF yapma.
- **Süre takibi:** Son geçerlilik tarihi yaklaşan belgeler için uyarı.
- **Evrak defteri** ve **personel** listesi.
- **Kopya uyarısı:** Aynı dosyayı ikinci kez eklerken haber verir.
- **Şifreli bölüm ve klasörler:** Dosyalar ve bilgileri gerçekten şifrelenir (AES-256-GCM). Şifre unutulursa kurtarma koduyla açılır.
- **Yedek:** Bütün arşivi tek bir ZIP dosyası olarak alma ve geri yükleme. Şifreli dosyalar yedekte de şifreli kalır.
- **Görünüm ve tasarım:** Açık ya da koyu tema, 6 renk, 4 dosya görünümü (büyük kartlar, küçük kartlar, liste, ayrıntılar), 3 klasör görünümü, yazı ve simge boyutu.

| | |
|---|---|
| ![Klasör](docs/2-klasor.png) | ![Görünüm ve tasarım](docs/3-gorunum.png) |
| ![Ayrıntılar görünümü](docs/4-ayrintilar.png) | ![Şifreli bölüm](docs/5-sifreli.png) |

Ekran görüntülerindeki belgeler ve kişi adları örnektir.

## Verileriniz nerede durur

- **Dosyalar:** `C:\Users\<kullanıcı adınız>\Dosya Arşivi` klasöründe, bölüm ve klasör adlarıyla.
- **Bilgiler** (ad, kişi, tarih, not gibi): `%APPDATA%\Dosya Arşivi\veri.json` dosyasında.
- **Şifreli bölümlerin dosyaları:** `Dosya Arşivi\.kilitli` adlı gizli klasörde, şifreli olarak. Bu klasörü silmeyin.

## Kaynaktan çalıştırma

[Node.js](https://nodejs.org) 20 ya da daha yeni bir sürüm gerekir.

```
cd masaustu
npm install
npm start        # programı açar
npm run dist     # Windows kurulum dosyasını masaustu/dist klasörüne üretir
```

`npm start` ve `npm run dist` önce `hazirla.js`'i çalıştırır. Bu betik, `web/index.html` sayfasını kütüphaneler ve yazı tipiyle birlikte `masaustu/ui` klasörüne kopyalar. Böylece program internetsiz çalışır.

## Klasörler

- `web/index.html`: Arayüzün tamamı, tek bir dosyada. Claude içinde çalışan web sürümü de budur.
- `masaustu/`: Windows programı (Electron).
  - `main.js`: Pencereyi açar, dosya işlemlerini yapar.
  - `preload.js`: Sayfa ile program arasındaki köprü.
  - `yerel.js`: Bilgileri bilgisayarda tutan katman.
  - `kurulum/kurulum.nsi`: Yayımlanan kurulum dosyasının betiği.
- `docs/`: Ekran görüntüleri.
