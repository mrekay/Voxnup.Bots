# Kapıcı

`Sosyal` `MIT` `Bot Manager 2.1+`

Kanala katılan yeni üyeyi seçtiğin odada karşılar, istersen kuralları özelden gönderir.

## Kendi botun olarak çalıştır

1. [developer.voxnup.com](https://developer.voxnup.com/bots) üzerinden bir bot oluştur, **bot token** ve **API anahtarını** al.
2. `kapici.js` dosyasını Bot Manager'ın `bots/` klasörüne kopyala. İstersen dosyadaki `this.name` ve mesajları değiştir; bot artık senin.
3. `kapici.json.example` dosyasını `bots/kapici.json` olarak kopyala, token ve API anahtarını yaz. **Bu dosyayı kimseyle paylaşma.**
4. Konsolda `bot start kapici` (sunucuda: `Voxnup.BotManager --headless --bot kapici`).
5. Botu kanalına davet bağlantısıyla ekle ve rolüne aşağıdaki izinleri ver.

## Kurulum (kanalda)

Karşılamanın yazılacağı odada `/kapici:kur` yaz. Mesajı `/kapici:mesaj Hoş geldin {etiket}!` ile değiştir, kuralları özelden göndermek için `/kapici:dm <metin>`.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `/kapici:kur [mesaj]` | Karşılamayı bu odada açar (Kanalı Yönet) |
| `/kapici:mesaj <metin>` | Karşılama mesajı; {etiket} ve {ad} yer tutucuları |
| `/kapici:dm <metin | kapat>` | Yeni üyeye özelden gidecek mesaj |
| `/kapici:kapat · /kapici:ac` | Karşılamayı durdurur / açar |
| `/kapici:onizle` | Mesajı sana göre gösterir |
| `/kapici:durum` | Ayarlar |

## Gerekli kanal izinleri

Mesaj Gönder, Kullanıcıları Etiketle

Komut adlarının önünde `/kapici:` var. `/kapici:` biçimi her zaman çalışır; botun hesap adını değiştirirsen `/<yeni ad>:komut` olur.
