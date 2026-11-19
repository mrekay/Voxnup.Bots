# Deprem

`Bildirim` `MIT` `Bot Manager 2.1+`

Kandilli ve AFAD verisini dakikada bir izler; eşiği geçen depremi abone odalara yazar.

## Kendi botun olarak çalıştır

1. [developer.voxnup.com](https://developer.voxnup.com/bots) üzerinden bir bot oluştur, **bot token** ve **API anahtarını** al.
2. `deprem.js` dosyasını Bot Manager'ın `bots/` klasörüne kopyala. İstersen dosyadaki `this.name` ve mesajları değiştir; bot artık senin.
3. `deprem.json.example` dosyasını `bots/deprem.json` olarak kopyala, token ve API anahtarını yaz. **Bu dosyayı kimseyle paylaşma.**
4. Konsolda `bot start deprem` (sunucuda: `Voxnup.BotManager --headless --bot deprem`).
5. Botu kanalına davet bağlantısıyla ekle ve rolüne aşağıdaki izinleri ver.

## Kurulum (kanalda)

Bildirimlerin geleceği odada `/deprem:abone 4` yaz (4.0 ve üstü). Bir ile daraltmak için `/deprem:il İzmir`.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `/deprem:abone [büyüklük]` | Bu odaya bildirim açar (en düşük 3.0) |
| `/deprem:il <il | tümü>` | Bir il ve 100 km yakını |
| `/deprem:iptal` | Aboneliği kapatır |
| `/deprem:son [adet]` | Son depremler |
| `/deprem:buyuk` | Son verideki en büyük deprem |

## Gerekli kanal izinleri

Mesaj Gönder

## Veri kaynağı

[api.orhanaydogdu.com.tr](https://api.orhanaydogdu.com.tr) (Kandilli ve AFAD'ın açık JSON aynası). Kaynağı değiştirmek için `this.kaynak = "afad"`.

Komut adlarının önünde `/deprem:` var. `/deprem:` biçimi her zaman çalışır; botun hesap adını değiştirirsen `/<yeni ad>:komut` olur.
