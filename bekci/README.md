# Bekçi

`Moderasyon` `MIT` `Bot Manager 3.0+`

Küfür, izinsiz link, flood ve BÜYÜK HARF filtresi; uyarı sayacı; sınıra gelen üyeye otomatik zaman aşımı.

## Kendi botun olarak çalıştır

1. [developer.voxnup.com](https://developer.voxnup.com/bots) üzerinden bir bot oluştur, **bot token** ve **API anahtarını** al.
2. `bekci.js` dosyasını Bot Manager'ın `bots/` klasörüne kopyala. İstersen dosyadaki `this.name` ve mesajları değiştir; bot artık senin.
3. `bekci.json.example` dosyasını `bots/bekci.json` olarak kopyala, token ve API anahtarını yaz. **Bu dosyayı kimseyle paylaşma.**
4. Konsolda `bot start bekci` (sunucuda: `Voxnup.BotManager --headless --bot bekci`).
5. Botu kanalına ekle (kanal ayarları > Botlar) ve rolüne aşağıdaki izinleri ver.

## Kurulum (kanalda)

Botun rolüne **Mesajları Yönet** ve **Üyelere Zaman Aşımı Uygula** izinlerini ver; rolü cezalandıracağı üyelerin rollerinden üstte olsun. Sonra kanalda `/` menüsünden **/bekci ac**. Yalnız sana görünen panelde:

- Filtre düğmeleri (Küfür, Link, Flood, Büyük harf): dokununca açılır/kapanır, açık olan yeşildir.
- **Bekçiyi durdur / aç** ve **Kayıtları bu odaya yaz**.
- Ceza listesi: "3 uyarıda 10 dk", "3 uyarıda 1 gün", "Ceza yok" gibi hazır seçenekler (Üyelere Zaman Aşımı Uygula yetkisi gerekir). Başka bir sayı için `/bekci ceza`.

Bir mesaja sağ tıklayıp (mobilde uzun basıp) **Uygulamalar → Uyar ve sil** seçersen mesaj silinir ve yazan uyarılır; uyarı ceza sayacına eklenir.

## Komutlar

Ayar komutları ve panel yalnız **Mesajları Yönet** yetkisi olanlara görünür; yanıtlar yalnız kullanana gider.

| Komut | Ne yapar |
|---|---|
| `/bekci ac` · `/bekci kapat` | Bu kanalda açar / durdurur |
| `/bekci panel` | Filtre düğmeleri, ceza listesi, kayıt odası |
| `/bekci filtre ad:<seç> acik:<evet/hayır>` | Filtreleri yönetir (link ve büyük harf varsayılan kapalı) |
| `/bekci kelime islem:<ekle/sil/liste> [kelime]` | Ek yasaklı kelimeler |
| `/bekci site islem:<ekle/sil/liste> [alan]` | Link filtresinde izinli siteler |
| `/bekci ceza uyari:<sayı> dakika:<dk>` | Kaç uyarıda kaç dakika zaman aşımı (0 = yok) |
| `/bekci log` | Kayıtları bu odaya yazar (tekrar seçince kapanır) |
| `/uyarilar kişi` · `/affet kişi` | Uyarı sayısı / sıfırlama |
| `/sustur kişi dakika [sebep]` · `/coz kişi` | Elle zaman aşımı / kaldırma (Üyelere Zaman Aşımı Uygula) |
| Sağ tık → Uygulamalar → **Uyar ve sil** | Mesajı siler, yazanı uyarır |

Yazarak da kullanılabilir: `/bekci:ac`, `/bekci:kapat`, `/bekci:durum`, `/bekci:filtre <kufur|link|flood|buyukharf> <ac|kapat>`, `/bekci:kelime <ekle|sil|liste> [kelime]`, `/bekci:site <ekle|sil|liste> [alan adı]`, `/bekci:ceza <uyarı> <dakika>`, `/bekci:log`, `/bekci:uyarilar @kişi`, `/bekci:affet @kişi`, `/bekci:sustur @kişi <dk> [sebep]`, `/bekci:coz @kişi`, `/bekci:yardim`.

## Gerekli kanal izinleri

Mesaj Gönder, Kullanıcıları Etiketle, Mesajları Yönet, Üyelere Zaman Aşımı Uygula

## Notlar

"Mesajları Yönet" yetkisi olanlar filtreye takılmaz. Zaman aşımı uygulanamazsa (botun rolü üyeden aşağıdaysa ya da izin yoksa) sebebi kayıt odasına ve Bot Manager loguna yazılır.

Yazılı komutlarda `/bekci:` biçimi her zaman çalışır; botun hesap adını değiştirirsen `/<yeni ad>:komut` olur.
