# Radyo

`Eğlence` `MIT` `Bot Manager 3.0+`

Sesli odaya katılır; Virgin Radio, Joy Türk, Metro FM gibi hazır istasyonları ya da istediğin ses adresini çalar.
Tek bir Radyo botu eklendiği her kanalda aynı anda çalar: her kanalın kendi sesli odası, istasyonu ve ses düzeyi vardır.

## Kendi botun olarak çalıştır

1. [developer.voxnup.com](https://developer.voxnup.com/bots) üzerinden bir bot oluştur, **bot token** ve **API anahtarını** al.
2. `radyo.js` dosyasını Bot Manager'ın `bots/` klasörüne kopyala. İstersen dosyadaki `this.name` ve mesajları değiştir; bot artık senin.
3. `radyo.json.example` dosyasını `bots/radyo.json` olarak kopyala, token ve API anahtarını yaz. **Bu dosyayı kimseyle paylaşma.**
4. Konsolda `bot start radyo` (sunucuda: `Voxnup.BotManager --headless --bot radyo`).
5. Botu kanalına ekle (kanal ayarları > Botlar) ve rolüne aşağıdaki izinleri ver.

## Kurulum (kanalda)

Botun rolüne sesli odalarda **Bağlan** ve **Konuş** izni ver. Sahne odasında bot dinleyici olarak girer; bir moderatör onu konuşmacı yapmalı.

Hazır istasyonlar: Virgin Radio, Joy Türk, Joy FM, Joy Jazz, Metro FM, Süper FM, Power Pop. Ad yazımı serbest: `!cal virgin`, `!cal joyturk`. Kanalın kendi istasyonlarını "Üyeleri Taşı" yetkisi olanlar ekler: `!istasyon ekle Lo-fi https://ornek.com/lofi.mp3` (hazır listeye eklemek için dosyadaki `HAZIR` dizisini düzenle).

## Komutlar

Komutlar `/` menüsünde de var; `!` ile yazmak da çalışır.

| Komut | Ne yapar |
|---|---|
| `/cal istasyon:<seç>` · `!cal <istasyon \| adres>` | Hazır istasyon ya da ses adresi çalar (MP3, Ogg; diğerleri ffmpeg ile) |
| `/katil` · `/dur` · `/ayril` | Odaya gelir / durdurur / odadan çıkar |
| `/ses yuzde:<0-200>` · `/calan` | Ses düzeyi / şu an çalan |
| `/istasyonlar` | Hazır ve kanalın kaydettiği istasyonlar |
| `!istasyon ekle <ad> <adres>` · `!istasyon sil <ad>` | Kanala istasyon kaydeder (Üyeleri Taşı yetkisi) |

## Gerekli kanal izinleri

Mesaj Gönder, Bağlan, Konuş

## Notlar

- Ses Bot Manager'ın çalıştığı bilgisayardan gider; o makinenin internet bağlantısı yayının kalitesini belirler. Bot Manager'ın VoxMan'a UDP ile bağlanabilmesi gerekir (tarayıcıdaki sesli sohbetle aynı).
- MP3 ve Ogg Vorbis akışları (Icecast/Shoutcast radyoların çoğu) ek kurulum olmadan çalınır. AAC, HLS (`.m3u8`) gibi akışlar için Bot Manager'ın makinesinde **ffmpeg** kurulu olmalı. YouTube/Spotify sayfa adresleri çalınamaz; doğrudan akış adresi gerekir.
- Bot her kanalda en çok bir sesli odadadır; bir kanaldaki `!dur`, `!ses`, `!ayril` yalnız o kanalı etkiler, öteki kanallarda çalan sürer. Ses düzeyi kanal başına saklanır.
- Kontrol komutlarını (`!dur`, `!ses`, `!ayril`) botla aynı sesli odadakiler (ve bot sahibi) kullanabilir.
- Odada bottan başka kimse kalmazsa bot o odadan 60 sn sonra çıkar.
- Birçok kanalda aynı anda çalmak için güncel Bot Manager gerekir; eski sürümde bot aynı anda tek odada çalar.
- Çaldığınız yayının telif ve yayın haklarından siz sorumlusunuz.

Hazır istasyonların akışları radyoların kendi yayın adresleridir; bir istasyon adresini değiştirirse `HAZIR` dizisini güncelle.
