# Voxnup açık kaynak botları

[Voxnup](https://voxnup.com) için hazır, forklanıp **kendi botun olarak** yayınlanabilen botlar. Her bot tek bir JavaScript dosyasıdır ve [Voxnup Bot Manager](https://developer.voxnup.com/docs) ile senin bilgisayarında ya da sunucunda çalışır. Voxnup botları barındırmaz.

| Bot | Kategori | Ne yapar |
|---|---|---|
| [Kapıcı](kapici/) | Sosyal | Yeni üyeleri karşılar, kuralları özelden gönderir; ayar paneli ve metin formu |
| [Bekçi](bekci/) | Moderasyon | Küfür/link/flood filtresi, uyarı, otomatik zaman aşımı; düğmeli filtre paneli |
| [Deprem](deprem/) | Bildirim | Kandilli/AFAD deprem bildirimleri |
| [Piyasa](piyasa/) | Araçlar | Döviz, altın, kripto; günlük piyasa özeti |
| [Hatırlatıcı](hatirlatici/) | Araçlar | Hatırlatmalar ve kanal etkinlikleri; Katılıyorum düğmesi |
| [Eğlence](eglence/) | Eğlence | Zar, Voxnup anketleri, düğmeli bilgi yarışması, seviye sistemi |
| [Radyo](radyo/) | Eğlence | Sesli odada internet radyosu ve ses adresi çalar |
| [VoxBot](voxbot/) | Resmi | Voxnup'ın barındırdığı hepsi bir arada bot: Kapıcı, Bekçi, Deprem, Hatırlatıcı, Eğlence ve Piyasa tek botta; modüller kanal başına açılıp kapanır (klasör botu) |

## En kolay yol: VoxBotMarket

Botların hepsi [VoxBotMarket](https://voxnup.com/bots)'te. Bir botun sayfasında **Kendi botun yap** düğmesine bas. Geliştirici sitesinde o şablondan bot hesabın açılır. Ardından iki dosya iner: bot dosyası ve bağlantı bilgilerin yazılı ayar dosyası. İkisini Bot Manager'ın `bots/` klasörüne koyman yeter.

## Elle kurulum

1. [Bot Manager](https://developer.voxnup.com/docs#indir)'ı indir (3.0 ya da üstü).
2. [developer.voxnup.com](https://developer.voxnup.com/bots)'da bir bot oluştur; bot token ve API anahtarını al.
3. İstediğin botun `.js` dosyasını Bot Manager'ın `bots/` klasörüne kopyala, `.json.example` dosyasını `bots/<ad>.json` olarak kaydedip kimlik bilgilerini yaz.
4. `bot start <ad>` — sonra botu kanalına davet et.

Her klasörün README'sinde kurulum, komutlar ve gereken kanal izinleri var.

Komutlar kanalın `/` menüsünde botun adı ve avatarıyla görünür; seçenekler listeden seçilir, ayar yanıtları yalnız kullanana gider. Eski yazılı biçimler (`!dolar`, `/kapici:kur` gibi) de çalışmaya devam eder.

## Klasör yapısı

```
<bot>/
  <bot>.js            bot kodu (paylaşması güvenli)
  <bot>.json.example  kimlik bilgisi şablonu (gerçeğini PAYLAŞMA)
  market.json         VoxBotMarket kaydı: ad, kategori, komutlar, izinler
  README.md
voxbot.d.ts           SDK tip tanımları (VS Code otomatik tamamlama)
```

## Katkı

Hata bildirimi ve yeni bot önerileri için issue aç ya da pull request gönder. Botlar tek dosya kalmalı; VoxBot klasör botudur (Bot Manager 3.0 klasör botlarında `require` var) ve modülleri bu botların kodundan gelir. Bir botta yapılan değişikliği `voxbot/moduller/` altındaki karşılığına da taşı.

## Lisans

MIT
