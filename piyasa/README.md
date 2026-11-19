# Piyasa

`Araçlar` `MIT` `Bot Manager 2.1+`

Döviz, altın ve kripto fiyatları; hafta içi her sabah istediğin saatte piyasa özeti.

## Kendi botun olarak çalıştır

1. [developer.voxnup.com](https://developer.voxnup.com/bots) üzerinden bir bot oluştur, **bot token** ve **API anahtarını** al.
2. `piyasa.js` dosyasını Bot Manager'ın `bots/` klasörüne kopyala. İstersen dosyadaki `this.name` ve mesajları değiştir; bot artık senin.
3. `piyasa.json.example` dosyasını `bots/piyasa.json` olarak kopyala, token ve API anahtarını yaz. **Bu dosyayı kimseyle paylaşma.**
4. Konsolda `bot start piyasa` (sunucuda: `Voxnup.BotManager --headless --bot piyasa`).
5. Botu kanalına davet bağlantısıyla ekle ve rolüne aşağıdaki izinleri ver.

## Kurulum (kanalda)

Kurulum gerekmez, `!dolar` yaz. Günlük özet için odada `/piyasa:ozet 09:00`.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `!dolar · !euro · !sterlin` | Döviz (alış/satış/değişim) |
| `!altin · !ceyrek · !yarim · !tam · !gumus · !ons · !brent` | Altın ve emtia |
| `!btc · !eth · !sol · !usdt` | Kripto |
| `!kur <kod>` | Herhangi bir döviz, ör. !kur CHF |
| `!piyasa` | Kısa özet |
| `!ozet <SS:DD | kapat>` | Hafta içi her gün bu odaya özet (Kanalı Yönet) |

## Gerekli kanal izinleri

Mesaj Gönder

## Veri kaynağı

[finans.truncgil.com](https://finans.truncgil.com) (döviz/altın) ve [CoinGecko](https://www.coingecko.com) (kripto). Fiyatlar bilgi amaçlıdır.

Komut adlarının önünde `!` var. `/piyasa:` biçimi her zaman çalışır; botun hesap adını değiştirirsen `/<yeni ad>:komut` olur.
