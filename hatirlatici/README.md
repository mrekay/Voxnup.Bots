# Hatırlatıcı

`Araçlar` `MIT` `Bot Manager 2.1+`

Kişisel hatırlatmalar ve kanal etkinlikleri; etkinlikler 15 dk önce ve tam vaktinde @everyone ile duyurulur.

## Kendi botun olarak çalıştır

1. [developer.voxnup.com](https://developer.voxnup.com/bots) üzerinden bir bot oluştur, **bot token** ve **API anahtarını** al.
2. `hatirlatici.js` dosyasını Bot Manager'ın `bots/` klasörüne kopyala. İstersen dosyadaki `this.name` ve mesajları değiştir; bot artık senin.
3. `hatirlatici.json.example` dosyasını `bots/hatirlatici.json` olarak kopyala, token ve API anahtarını yaz. **Bu dosyayı kimseyle paylaşma.**
4. Konsolda `bot start hatirlatici` (sunucuda: `Voxnup.BotManager --headless --bot hatirlatici`).
5. Botu kanalına davet bağlantısıyla ekle ve rolüne aşağıdaki izinleri ver.

## Kurulum (kanalda)

Kurulum gerekmez. Etkinlik duyurusu için botun rolüne **@everyone Etiketle** izni ver.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `!hatirlat <zaman> <ne?>` | Zaman: 20dk, 1sa30dk, 3g, 21:30, yarın 10:00, cuma 21:00, 24.12 20:00 |
| `!hatirlatmalarim · !sil <no>` | Hatırlatmaların / silme |
| `!etkinlik <zaman> <başlık>` | Kanal etkinliği (@everyone Etiketle yetkisi) |
| `!etkinlikler · !etkinliksil <no>` | Yaklaşan etkinlikler / iptal |

## Gerekli kanal izinleri

Mesaj Gönder, Kullanıcıları Etiketle, @everyone Etiketle

## Notlar

Saatler Türkiye saatidir (UTC+3); dosyanın başındaki `SAAT_DILIMI` ile değiştirilebilir. Bot kapalıyken vakti geçen hatırlatmalar bot açılınca gönderilir.

Komut adlarının önünde `!` var. `/hatirlatici:` biçimi her zaman çalışır; botun hesap adını değiştirirsen `/<yeni ad>:komut` olur.
