# Piyasa

`Araçlar` `MIT` `Bot Manager 3.0+`

Döviz, altın ve kripto fiyatları; hafta içi her sabah istediğin saatte piyasa özeti.

## Kendi botun olarak çalıştır

1. [developer.voxnup.com](https://developer.voxnup.com/bots) üzerinden bir bot oluştur, **bot token** ve **API anahtarını** al.
2. `piyasa.js` dosyasını Bot Manager'ın `bots/` klasörüne kopyala. İstersen dosyadaki `this.name` ve mesajları değiştir; bot artık senin.
3. `piyasa.json.example` dosyasını `bots/piyasa.json` olarak kopyala, token ve API anahtarını yaz. **Bu dosyayı kimseyle paylaşma.**
4. Konsolda `bot start piyasa` (sunucuda: `Voxnup.BotManager --headless --bot piyasa`).
5. Botu kanalına ekle (kanal ayarları > Botlar) ve rolüne aşağıdaki izinleri ver.

## Kurulum (kanalda)

Kurulum gerekmez: `/` menüsünden **/fiyat** seç ya da `!dolar` yaz. Her fiyat yanıtında **Yenile** düğmesi var; basınca aynı mesaj güncel fiyatla yenilenir. Günlük özet için odada **/ozet saat:09:00** (Kanalı Yönet; botla özel mesajda herkes kurabilir).

## Komutlar

| Komut | Ne yapar |
|---|---|
| `/fiyat kalem:<seç>` | Dolar, Euro, Sterlin, altın çeşitleri, gümüş, ons, Brent, BTC, ETH, SOL, USDT |
| `!dolar` · `!euro` · `!sterlin` | Döviz (alış/satış/değişim) |
| `!altin` · `!ceyrek` · `!yarim` · `!tam` · `!gumus` · `!ons` · `!brent` | Altın ve emtia |
| `!btc` · `!eth` · `!sol` · `!usdt` | Kripto |
| `/kur kod:<kod>` · `!kur <kod>` | Herhangi bir döviz, ör. CHF; `/kur`da kod yazarken önerilir |
| `/piyasa` · `!piyasa` | Kısa özet |
| `/ozet saat:<SS:DD ya da kapat>` · `!ozet <SS:DD ya da kapat>` | Hafta içi her gün bu odaya özet (Kanalı Yönet) |

## Gerekli kanal izinleri

Mesaj Gönder

## Veri kaynağı

[finans.truncgil.com](https://finans.truncgil.com) (döviz/altın) ve [CoinGecko](https://www.coingecko.com) (kripto). Fiyatlar bilgi amaçlıdır.

Yazılı komutlar `!` ile başlar; `/piyasa:komut` biçimi de her zaman çalışır. Botun hesap adını değiştirirsen `/<yeni ad>:komut` olur.
