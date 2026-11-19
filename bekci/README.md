# Bekçi

`Moderasyon` `MIT` `Bot Manager 2.1+`

Küfür, izinsiz link, flood ve BÜYÜK HARF filtresi; uyarı sayacı; sınıra gelen üyeye otomatik zaman aşımı.

## Kendi botun olarak çalıştır

1. [developer.voxnup.com](https://developer.voxnup.com/bots) üzerinden bir bot oluştur, **bot token** ve **API anahtarını** al.
2. `bekci.js` dosyasını Bot Manager'ın `bots/` klasörüne kopyala. İstersen dosyadaki `this.name` ve mesajları değiştir; bot artık senin.
3. `bekci.json.example` dosyasını `bots/bekci.json` olarak kopyala, token ve API anahtarını yaz. **Bu dosyayı kimseyle paylaşma.**
4. Konsolda `bot start bekci` (sunucuda: `Voxnup.BotManager --headless --bot bekci`).
5. Botu kanalına davet bağlantısıyla ekle ve rolüne aşağıdaki izinleri ver.

## Kurulum (kanalda)

Botun rolüne **Mesajları Yönet** ve **Üyelere Zaman Aşımı Uygula** izinlerini ver; rolü cezalandıracağı üyelerin rollerinden üstte olsun. Sonra kanalda `/bekci:ac`.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `/bekci:ac · /bekci:kapat` | Bu kanalda açar / durdurur |
| `/bekci:durum` | Ayarlar |
| `/bekci:filtre <kufur|link|flood|buyukharf> <ac|kapat>` | Filtreleri yönetir (link ve büyük harf varsayılan kapalı) |
| `/bekci:kelime <ekle|sil|liste> [kelime]` | Ek yasaklı kelimeler |
| `/bekci:site <ekle|sil|liste> [alan adı]` | Link filtresinde izinli siteler |
| `/bekci:ceza <uyarı> <dakika>` | Kaç uyarıda kaç dakika zaman aşımı (0 = yok) |
| `/bekci:log` | Kayıtları bu odaya yazar |
| `/bekci:uyarilar @kişi · /bekci:affet @kişi` | Uyarı sayısı / sıfırlama |
| `/bekci:sustur @kişi <dk> [sebep] · /bekci:coz @kişi` | Elle zaman aşımı / kaldırma |

## Gerekli kanal izinleri

Mesaj Gönder, Kullanıcıları Etiketle, Mesajları Yönet, Üyelere Zaman Aşımı Uygula

## Notlar

"Mesajları Yönet" yetkisi olanlar filtreye takılmaz.

Komut adlarının önünde `/bekci:` var. `/bekci:` biçimi her zaman çalışır; botun hesap adını değiştirirsen `/<yeni ad>:komut` olur.
