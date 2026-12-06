# VoxBot

`Resmi` `Voxnup barındırır` `MIT` `Bot Manager 3.0+`

Voxnup'ın resmi, hepsi bir arada botu. Bu depodaki açık kaynak botların modüllerini tek botta toplar:

| Modül | Kaynak bot | Ne yapar | Eklenince |
|---|---|---|---|
| Karşılama | [Kapıcı](../kapici/) | Yeni üyeyi seçilen odada karşılar, isterse kuralları özelden gönderir | kapalı |
| Moderasyon | [Bekçi](../bekci/) | Küfür, link, flood, büyük harf filtresi; uyarı sınırında zaman aşımı | kapalı |
| Deprem | [Deprem](../deprem/) | Kandilli/AFAD son depremler ve oda bildirimi | kapalı |
| Hatırlatıcı | [Hatırlatıcı](../hatirlatici/) | Kişisel hatırlatmalar, kanal etkinlikleri | açık |
| Eğlence | [Eğlence](../eglence/) | Zar, anket, bilgi yarışması, seviye | açık |
| Piyasa | [Piyasa](../piyasa/) | Döviz, altın, kripto; günlük özet | kapalı |

Radyo ayrı bir bottur, VoxBot'ta yoktur.

## Kanalda

VoxBot kanala eklenince kısa bir tanıtım mesajı yazar; mesajdaki **Modülleri yönet** düğmesi ayar panelini açar.

- `/voxbot panel`: modüllerin listesi ve her biri için aç/kapat düğmesi. Yalnız **Kanalı Yönet** yetkisi olanlar kullanır.
- `/voxbot modul ad:<modül> acik:<evet/hayır>`: tek bir modülü açar ya da kapatır.
- Yazarak: `/voxbot:panel`, `/voxbot:modul eğlence kapat`.

Ayarlar kanal başınadır; bir kanalda kapatılan modül diğer kanalları etkilemez. DM ve gruplarda bütün modüller açıktır.
Kapalı modülün komutu "Bu modül bu kanalda kapalı. /voxbot panel ile açabilirsin." yanıtını verir; `!zar` gibi önekli
yazılara kapalı kanalda yanıt verilmez (başka botlar da `!` kullanabilir).

Panelden açılınca:

- **Karşılama** paneli açtığın odada varsayılan mesajla kurulur. Metni, özel mesajı ve odayı `/kapici panel` ile değiştir.
- **Moderasyon** küfür ve flood filtresiyle başlar (3 uyarıda 10 dk zaman aşımı). Ayrıntılar `/bekci panel`.
- **Deprem** bildirim almak istediğin odada `/deprem abone` ister.
- **Piyasa** komutları hemen çalışır; her sabah özet için `/piyasaozet saat:09:00`.

## Komutlar

| Modül | Komutlar |
|---|---|
| Ayarlar | `/voxbot panel` · `/voxbot modul` |
| Karşılama | `/kapici kur [mesaj]` · `/kapici panel` · `/kapici mesaj` · `/kapici dm` · `/kapici ac` · `/kapici kapat` · `/kapici onizle` |
| Moderasyon | `/bekci panel` · `/bekci filtre` · `/bekci kelime` · `/bekci site` · `/bekci ceza` · `/bekci log` · `/sustur` · `/coz` · `/uyarilar` · `/affet` · mesaja sağ tık → **Uyar ve sil** |
| Deprem | `/deprem son [adet]` · `/deprem buyuk` · `/deprem abone [esik] [il]` · `/deprem il` · `/deprem iptal` |
| Hatırlatıcı | `/hatirlat` · `/hatirlatmalarim` · `/hatirlatmasil` · `/etkinlik` · `/etkinlikler` · `/etkinliksil` |
| Eğlence | `/zar` · `/yazitura` · `/sec` · `/8top` · `/anket` · `/anketdurum` · `/anketbitir` · `/bilgi` · `/puan` · `/liderler` · `/seviye` · `/siralama` |
| Piyasa | `/fiyat` · `/kur` · `/piyasa` · `/piyasaozet` · yazarak `!dolar` `!euro` `!altin` `!ceyrek` `!btc` ... |

Tek dosyalı botlardan farklı adlar (birden çok modül tek botta karışmasın diye):

| Tek dosyalı bot | VoxBot |
|---|---|
| Deprem `/abone`, `/son`, `/buyuk`, `/il`, `/iptal` | `/deprem abone`, `/deprem son`, `/deprem buyuk`, `/deprem il`, `/deprem iptal` |
| Hatırlatıcı `/sil` | `/hatirlatmasil` (yazarak `!sil` de olur) |
| Piyasa `/ozet` | `/piyasaozet` (yazarak `!ozet` de olur) |
| Kapıcı `/kapici:kur`, Bekçi `/bekci:ac` gibi düz yazılı komutlar | `/voxbot:kapici kur`, `/voxbot:bekci ac` |

Yazılı komutların hepsi `/voxbot:komut` biçimiyle de çalışır; liste `/voxbot:yardim`.

## Gerekli kanal izinleri

Mesaj Gönder, Kullanıcıları Etiketle. Modüle göre: Mesajları Yönet ve Üyelere Zaman Aşımı Uygula (Moderasyon),
@everyone Etiketle (Hatırlatıcı etkinlikleri).

## Davranış

- VoxBot aynı zamanda Voxnup'ın sistem hesabıdır: kendi mesajlarına ve sistem mesajlarına tepki vermez.
- Bot hesaplarına hiçbir modül kendiliğinden dokunmaz: bot mesajları filtrelenmez, botlar karşılanmaz, XP kazanmaz,
  botların yazılı komutları çalışmaz.
- Bir VoxBot birçok kanala aynı anda hizmet eder; bütün ayarlar kanal (ya da oda) anahtarıyla saklanır.
  Zamanlı gönderimler (deprem bildirimi, hatırlatma, etkinlik, piyasa özeti) modül o kanalda kapalıysa gönderilmez.

## Çalıştırma (Bot Manager)

VoxBot bir **klasör botudur**. Bot Manager'ın `bots/` klasörüne şunlar gerekir:

```
bots/
  voxbot/
    index.js            giriş
    lib/modul.js        modül tabanı (kanal kapısı, modül başına hafıza dosyaları)
    moduller/kapici.js  moduller/bekci.js  moduller/deprem.js
    moduller/hatirlatici.js  moduller/eglence.js  moduller/piyasa.js
  voxbot.json           kimlik bilgileri (voxbot.json.example'dan; PAYLAŞMA)
  voxbot.d.ts           isteğe bağlı, VS Code otomatik tamamlama
```

Sonra `bot start voxbot`. Hafıza `states/voxbot/` altında modül önekli dosyalardadır (`moduller.json`,
`kapici-kanallar.json`, `bekci-kanallar.json`, `deprem-aboneler.json`, `hatirlatici-kayitlar.json`, `eglence-seviye.json` ...).

## Yeni modül eklemek

`moduller/` altına `Modul`'den türeyen bir sınıf yaz (`super(bot, "kimlik")`), `index.js`'deki `MODULLER` listesine ekle.
`this.command`, `this.component`, `this.modal`, `this.contextMenu` kanal kapısıyla kaydolur; `this.getState` /
`setState` dosya adları modül adıyla öneklenir; diğer VoxBot yöntemleri olduğu gibi kullanılır. İsteğe bağlı
`onMessage` ve `onMemberJoined` yalnız modülün açık olduğu kanallardan gelir, `onReady` her modüle gelir (zamanlı
gönderimde kanal kapısına `this.acik(kanal)` ile bakılır); panelden açılınca
`modulAcildi(ctx)` çağrılır (dönen metin panelde gösterilir). Aynı komut adını iki modül kaydederse bot açılmaz.
