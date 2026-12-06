# Deprem

`Bildirim` `MIT` `Bot Manager 3.0+`

Kandilli ve AFAD verisini dakikada bir izler; eşiği geçen depremi abone odalara yazar.

## Kendi botun olarak çalıştır

1. [developer.voxnup.com](https://developer.voxnup.com/bots) üzerinden bir bot oluştur, **bot token** ve **API anahtarını** al.
2. `deprem.js` dosyasını Bot Manager'ın `bots/` klasörüne kopyala. İstersen dosyadaki `this.name` ve mesajları değiştir; bot artık senin.
3. `deprem.json.example` dosyasını `bots/deprem.json` olarak kopyala, token ve API anahtarını yaz. **Bu dosyayı kimseyle paylaşma.**
4. Konsolda `bot start deprem` (sunucuda: `Voxnup.BotManager --headless --bot deprem`).
5. Botu kanalına ekle (kanal ayarları > Botlar) ve rolüne aşağıdaki izinleri ver.

## Kurulum (kanalda)

Bildirimlerin geleceği odada `/` menüsünden **/abone** komutunu seç; istersen eşiği (ör. 4.0 ve üstü) ve ili seç. Yalnız sana görünen panelde eşiği listeden değiştirebilir, il filtresini kaldırabilir ya da bildirimi kapatabilirsin. İl adı yazarken 81 il önerilir; "Tümü" bütün Türkiye demektir.

Kanal odasında ayarları **Kanalı Yönet** yetkisi olanlar değiştirir. Botla özel mesajda ya da grupta herkes kendi odasına abone olabilir.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `/abone [esik] [il]` | Bu odaya bildirim açar (en düşük 3.0), ayar panelini gösterir |
| `/il il:<il ya da Tümü>` | Bir il ve 100 km yakını |
| `/iptal` | Aboneliği kapatır |
| `/son [adet]` | Son depremler (en çok 10) |
| `/buyuk` | Son verideki en büyük deprem |

Yazarak da kullanılabilir: `/deprem:abone [büyüklük]`, `/deprem:il <il | tümü>`, `/deprem:iptal`, `/deprem:son [adet]`, `/deprem:buyuk`, `/deprem:yardim`.

## Gerekli kanal izinleri

Mesaj Gönder

## Veri kaynağı

[api.orhanaydogdu.com.tr](https://api.orhanaydogdu.com.tr) (Kandilli ve AFAD'ın açık JSON aynası). Kaynağı değiştirmek için `this.kaynak = "afad"`.

Yazılı komutlarda `/deprem:` biçimi her zaman çalışır; botun hesap adını değiştirirsen `/<yeni ad>:komut` olur.
