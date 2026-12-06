# Hatırlatıcı

`Araçlar` `MIT` `Bot Manager 3.0+`

Kişisel hatırlatmalar ve kanal etkinlikleri; etkinliğe Katılıyorum düğmesiyle katılınır, 15 dk önce ve tam vaktinde @everyone ile duyurulur.

## Kendi botun olarak çalıştır

1. [developer.voxnup.com](https://developer.voxnup.com/bots) üzerinden bir bot oluştur, **bot token** ve **API anahtarını** al.
2. `hatirlatici.js` dosyasını Bot Manager'ın `bots/` klasörüne kopyala. İstersen dosyadaki `this.name` ve mesajları değiştir; bot artık senin.
3. `hatirlatici.json.example` dosyasını `bots/hatirlatici.json` olarak kopyala, token ve API anahtarını yaz. **Bu dosyayı kimseyle paylaşma.**
4. Konsolda `bot start hatirlatici` (sunucuda: `Voxnup.BotManager --headless --bot hatirlatici`).
5. Botu kanalına ekle (kanal ayarları > Botlar) ve rolüne aşağıdaki izinleri ver.

## Kurulum (kanalda)

Kurulum gerekmez. Etkinlik duyurusu için botun rolüne **@everyone Etiketle** izni ver.

- **/hatirlat**: zamanı ve ne hatırlatılacağını yaz (zaman yazarken örnekler önerilir). Onay yalnız sana görünür; vakti gelince bot seni odada etiketler.
- **/hatirlatmalarim**: hatırlatmalarını listeler; menüden seçtiklerin silinir.
- **/etkinlik**: zaman ve başlık vermezsen form açılır (zaman, başlık, açıklama). Etkinlik mesajında **Katılıyorum** ve **Kimler katılıyor?** düğmeleri var; katılım sayısı mesajda güncellenir. Etkinlik 15 dk önce ve tam vaktinde @everyone ile duyurulur, başlarken katılanlar etiketlenir ve düğmeler kalkar. Etkinlik komutları yalnız **@everyone Etiketle** yetkisi olanlara görünür.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `/hatirlat zaman:<zaman> ne:<ne?>` | Zaman: 20dk, 1sa30dk, 3g, 21:30, yarın 10:00, cuma 21:00, 24.12 20:00 |
| `/hatirlatmalarim` · `/sil no:<seç>` | Hatırlatmaların / silme |
| `/etkinlik [zaman] [baslik]` | Kanal etkinliği (@everyone Etiketle yetkisi) |
| `/etkinlikler` · `/etkinliksil no:<seç>` | Yaklaşan etkinlikler / iptal |

Yazarak da kullanılabilir: `!hatirlat <zaman> <ne?>`, `!hatirlatmalarim`, `!sil <no>`, `!etkinlik <zaman> <başlık>`, `!etkinlikler`, `!etkinliksil <no>`.

## Gerekli kanal izinleri

Mesaj Gönder, Kullanıcıları Etiketle, @everyone Etiketle

## Notlar

Saatler Türkiye saatidir (UTC+3); dosyanın başındaki `SAAT_DILIMI` ile değiştirilebilir. Bot kapalıyken vakti geçen hatırlatmalar bot açılınca gönderilir.

Yazılı komutlar `!` ile başlar; `/hatirlatici:komut` biçimi de her zaman çalışır. Botun hesap adını değiştirirsen `/<yeni ad>:komut` olur.
