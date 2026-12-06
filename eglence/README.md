# Eğlence

`Eğlence` `MIT` `Bot Manager 3.0+`

Zar, yazı-tura, seçim, sihirli 8 top, Voxnup anketleri, düğmeli bilgi yarışması ve mesajla seviye atlama.

## Kendi botun olarak çalıştır

1. [developer.voxnup.com](https://developer.voxnup.com/bots) üzerinden bir bot oluştur, **bot token** ve **API anahtarını** al.
2. `eglence.js` dosyasını Bot Manager'ın `bots/` klasörüne kopyala. İstersen dosyadaki `this.name` ve mesajları değiştir; bot artık senin.
3. `eglence.json.example` dosyasını `bots/eglence.json` olarak kopyala, token ve API anahtarını yaz. **Bu dosyayı kimseyle paylaşma.**
4. Konsolda `bot start eglence` (sunucuda: `Voxnup.BotManager --headless --bot eglence`).
5. Botu kanalına ekle (kanal ayarları > Botlar) ve rolüne aşağıdaki izinleri ver.

## Kurulum (kanalda)

Kurulum gerekmez; komutlar `/` menüsünde.

- **Anket**: Voxnup'ın yerleşik anketi açılır, herkes şıkka dokunarak oy verir. `/anket`te şıkları `|` ile ayır; birden çok seçim ve süre (1 saat - 7 gün) seçilebilir. `/anketbitir` anketi erken bitirip sonuçları yazar.
- **Bilgi yarışması**: soru dört şıklı düğmelerle gelir. İlk doğru cevaplayan puan alır; yanlış şıkka dokunan o soruda tekrar deneyemez. Cevabı yazmak da olur.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `/zar [yuz]` · `/yazitura` · `/sec secenekler:<a \| b \| c>` · `/8top soru:<soru>` | Şans oyunları |
| `/anket soru:<soru> secenekler:<A \| B \| C> [coklu] [sure]` | Anket (2-10 şık, şık en çok 55 karakter) |
| `/anketdurum` · `/anketbitir` | Son anketin ara sonucu / bitir (açan kişi ya da moderatör) |
| `/bilgi` · `/puan` · `/liderler` | Bilgi yarışması: 30 sn içinde ilk doğru cevap puan alır |
| `/seviye [kişi]` · `/siralama` | Mesaj seviyesi: dakikada en çok bir kez 15-25 XP |

Yazarak da kullanılabilir: `!zar [yüz]`, `!yazitura`, `!sec a | b | c`, `!8top <soru>`, `!anket "Soru?" "A" "B" ...`, `!anketdurum`, `!anketbitir`, `!bilgi`, `!puan`, `!liderler`, `!seviye [@kişi]`, `!siralama`.

## Gerekli kanal izinleri

Mesaj Gönder, Kullanıcıları Etiketle

## Notlar

Kendi sorularını `SORULAR` listesine ekleyebilirsin: doğru cevap (`c`) ve düğmelerde gösterilecek üç yanlış şık (`y`).

Yazılı komutlar `!` ile başlar; `/eglence:komut` biçimi de her zaman çalışır. Botun hesap adını değiştirirsen `/<yeni ad>:komut` olur.
