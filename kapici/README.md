# Kapıcı

`Sosyal` `MIT` `Bot Manager 3.0+`

Kanala katılan yeni üyeyi seçtiğin odada karşılar, istersen kuralları özelden gönderir.

## Kendi botun olarak çalıştır

1. [developer.voxnup.com](https://developer.voxnup.com/bots) üzerinden bir bot oluştur, **bot token** ve **API anahtarını** al.
2. `kapici.js` dosyasını Bot Manager'ın `bots/` klasörüne kopyala. İstersen dosyadaki `this.name` ve mesajları değiştir; bot artık senin.
3. `kapici.json.example` dosyasını `bots/kapici.json` olarak kopyala, token ve API anahtarını yaz. **Bu dosyayı kimseyle paylaşma.**
4. Konsolda `bot start kapici` (sunucuda: `Voxnup.BotManager --headless --bot kapici`).
5. Botu kanalına ekle (kanal ayarları > Botlar) ve rolüne aşağıdaki izinleri ver.

## Kurulum (kanalda)

Karşılamanın yazılacağı odada `/` menüsünden **/kapici kur** komutunu seç. Yalnız sana görünen bir ayar paneli açılır:

- **Durdur / Aç**: karşılamayı durdurur ya da açar.
- **Metinleri düzenle**: karşılama mesajını ve yeni üyeye özelden gidecek mesajı (kurallar vb.) bir formda düzenlersin. Özel mesaj boş kalırsa gönderilmez.
- **Önizle**: mesajı sana göre gösterir.
- **Bu odaya taşı**: paneli başka bir odada açtıysan karşılamayı o odaya taşır.

Mesajda `{etiket}` yeni üyeyi etiketler, `{ad}` adını yazar. Komutları ve paneli yalnız **Kanalı Yönet** yetkisi olanlar görür ve kullanır. Bot başka bot hesaplarını karşılamaz.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `/kapici kur [mesaj]` | Karşılamayı bu odada açar, ayar panelini gösterir |
| `/kapici panel` | Ayar paneli |
| `/kapici mesaj metin:<metin>` | Karşılama mesajı; `{etiket}` ve `{ad}` yer tutucuları |
| `/kapici dm [metin]` | Yeni üyeye özelden gidecek mesaj; boş bırakılırsa kapanır |
| `/kapici ac` · `/kapici kapat` | Karşılamayı açar / durdurur |
| `/kapici onizle` | Mesajı sana göre gösterir |

Yazarak da kullanılabilir: `/kapici:kur [mesaj]`, `/kapici:mesaj <metin>`, `/kapici:dm <metin | kapat>`, `/kapici:ac`, `/kapici:kapat`, `/kapici:onizle`, `/kapici:durum`, `/kapici:yardim`.

## Gerekli kanal izinleri

Mesaj Gönder, Kullanıcıları Etiketle

Yazılı komutlarda `/kapici:` biçimi her zaman çalışır; botun hesap adını değiştirirsen `/<yeni ad>:komut` olur.
