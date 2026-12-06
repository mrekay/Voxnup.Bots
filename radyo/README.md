# Radyo

`Eğlence` `MIT` `Bot Manager 3.0+`

Sesli odaya katılır, internet radyosu ya da ses adresi çalar; kayıtlı istasyon listesi.

## Kendi botun olarak çalıştır

1. [developer.voxnup.com](https://developer.voxnup.com/bots) üzerinden bir bot oluştur, **bot token** ve **API anahtarını** al.
2. `radyo.js` dosyasını Bot Manager'ın `bots/` klasörüne kopyala. İstersen dosyadaki `this.name` ve mesajları değiştir; bot artık senin.
3. `radyo.json.example` dosyasını `bots/radyo.json` olarak kopyala, token ve API anahtarını yaz. **Bu dosyayı kimseyle paylaşma.**
4. Konsolda `bot start radyo` (sunucuda: `Voxnup.BotManager --headless --bot radyo`).
5. Botu kanalına ekle (kanal ayarları > Botlar) ve rolüne aşağıdaki izinleri ver.

## Kurulum (kanalda)

Botun rolüne sesli odalarda **Bağlan** ve **Konuş** izni ver. Sahne odasında bot dinleyici olarak girer; bir moderatör onu konuşmacı yapmalı.

İstasyon listesi boş başlar. "Üyeleri Taşı" yetkisi olanlar ekler: `!istasyon ekle Lo-fi https://ornek.com/lofi.mp3`

## Komutlar

| Komut | Ne yapar |
|---|---|
| `!katil` | Bulunduğun sesli odaya gelir |
| `!cal <adres \| istasyon>` | İnternet radyosu ya da ses adresi çalar (MP3, Ogg; diğerleri ffmpeg ile) |
| `!dur · !ayril` | Durdurur / odadan çıkar |
| `!ses <0-200> · !calan` | Ses düzeyi / şu an çalan |
| `!istasyonlar · !istasyon ekle <ad> <adres> · !istasyon sil <ad>` | Kayıtlı istasyonlar (ekleme/silme: Üyeleri Taşı yetkisi) |

## Gerekli kanal izinleri

Mesaj Gönder, Bağlan, Konuş

## Notlar

- Ses Bot Manager'ın çalıştığı bilgisayardan gider; o makinenin internet bağlantısı yayının kalitesini belirler. Bot Manager'ın VoxMan'a UDP ile bağlanabilmesi gerekir (tarayıcıdaki sesli sohbetle aynı).
- MP3 ve Ogg Vorbis akışları (Icecast/Shoutcast radyoların çoğu) ek kurulum olmadan çalınır. AAC, HLS (`.m3u8`) gibi akışlar için Bot Manager'ın makinesinde **ffmpeg** kurulu olmalı. YouTube/Spotify sayfa adresleri çalınamaz; doğrudan akış adresi gerekir.
- Kontrol komutlarını (`!dur`, `!ses`, `!ayril`) botla aynı sesli odadakiler (ve bot sahibi) kullanabilir.
- Odada bottan başka kimse kalmazsa bot 60 sn sonra çıkar.
- Çaldığınız yayının telif ve yayın haklarından siz sorumlusunuz.

Komut adlarının önünde `!` var. `/radyo:` biçimi her zaman çalışır; botun hesap adını değiştirirsen `/<yeni ad>:komut` olur.
