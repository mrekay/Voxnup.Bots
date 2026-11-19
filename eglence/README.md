# Eğlence

`Eğlence` `MIT` `Bot Manager 2.1+`

Zar, yazı-tura, seçim, sihirli 8 top, anket, bilgi yarışması ve mesajla seviye atlama.

## Kendi botun olarak çalıştır

1. [developer.voxnup.com](https://developer.voxnup.com/bots) üzerinden bir bot oluştur, **bot token** ve **API anahtarını** al.
2. `eglence.js` dosyasını Bot Manager'ın `bots/` klasörüne kopyala. İstersen dosyadaki `this.name` ve mesajları değiştir; bot artık senin.
3. `eglence.json.example` dosyasını `bots/eglence.json` olarak kopyala, token ve API anahtarını yaz. **Bu dosyayı kimseyle paylaşma.**
4. Konsolda `bot start eglence` (sunucuda: `Voxnup.BotManager --headless --bot eglence`).
5. Botu kanalına davet bağlantısıyla ekle ve rolüne aşağıdaki izinleri ver.

## Kurulum (kanalda)

Kurulum gerekmez.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `!zar [yüz] · !yazitura · !sec a | b | c · !8top <soru>` | Şans oyunları |
| `!anket "Soru?" "A" "B" ...` | Anket (oda başına bir tane, en çok 10 seçenek) |
| `!oy <no> · !anketdurum · !anketbitir` | Oy ver / ara sonuç / bitir (açan kişi ya da moderatör) |
| `!bilgi · !puan · !liderler` | Bilgi yarışması: 30 sn içinde ilk doğru cevap puan alır |
| `!seviye [@kişi] · !siralama` | Mesaj seviyesi: dakikada en çok bir kez 15-25 XP |

## Gerekli kanal izinleri

Mesaj Gönder, Kullanıcıları Etiketle

## Notlar

Kendi sorularını `SORULAR` listesine ekleyebilirsin.

Komut adlarının önünde `!` var. `/eglence:` biçimi her zaman çalışır; botun hesap adını değiştirirsen `/<yeni ad>:komut` olur.
