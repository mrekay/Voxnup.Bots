/// <reference path="./voxbot.d.ts" />
/*
 * Radyo — Voxnup açık kaynak bot (MIT)
 * Sesli odaya katılır ve bir internet radyosunu ya da ses dosyası adresini çalar.
 *
 *   !katil              bulunduğun sesli odaya gelir
 *   !cal <adres|ad>     adresi (https://...mp3, Icecast/Shoutcast akışı) ya da kayıtlı istasyonu çalar
 *   !dur                durdurur        !ayril   odadan çıkar
 *   !ses <0-200>        ses düzeyi (%)  !calan   şu an ne çalıyor
 *   !istasyonlar        hazır ve kayıtlı istasyonlar (ör. !cal virgin, !cal joy türk)
 *   !istasyon ekle <ad> <adres> · !istasyon sil <ad>   (Üyeleri Taşı yetkisi)
 *   Aynı komutlar / menüsünde de var: /cal (istasyon listeden seçilir), /dur, /ses, /calan, /istasyonlar, /katil, /ayril
 *
 * Bot Manager 2.2+ (bot.voice). MP3, Ogg Vorbis ve WAV ek kurulum olmadan çalınır; AAC/HLS gibi
 * diğer akışlar için Bot Manager'ın makinesinde ffmpeg kurulu olmalı.
 * Botun rolünde sesli odada "Bağlan" ve "Konuş" izni olmalı.
 */

const BOS_ODA_CIKIS_SN = 60;   // odada kimse kalmazsa bu kadar sonra çıkar
const EN_COK_ISTASYON = 30;
const ST = "https://playerservices.streamtheworld.com/api/livestream-redirect/";
// Hazır istasyonlar (MP3 akışı; ek kurulum gerekmez). Kanalın kendi kaydettiği aynı adlı istasyon öne geçer.
const HAZIR = [
    { ad: "Virgin Radio", adres: ST + "VIRGIN_RADIO.mp3" },
    { ad: "Joy Türk",     adres: ST + "JOY_TURK.mp3" },
    { ad: "Joy FM",       adres: ST + "JOY_FM.mp3" },
    { ad: "Joy Jazz",     adres: ST + "JOY_JAZZ.mp3" },
    { ad: "Metro FM",     adres: ST + "METRO_FM.mp3" },
    { ad: "Süper FM",     adres: ST + "SUPER_FM.mp3" },
    { ad: "Power Pop",    adres: "https://listen.powerapp.com.tr/powerpop/mpeg/icecast.audio" },
];
// "Joy Türk", "joyturk", "joy-türk", "JOYTÜRK" hepsi aynı anahtara düşer.
const anahtar = (s) => String(s || "").toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ü/g, "u").replace(/ö/g, "o")
    .replace(/ş/g, "s").replace(/ç/g, "c").replace(/ğ/g, "g").replace(/[^a-z0-9]/g, "");

function etiket(bot, u) {
    if (typeof bot.mention === "function") return bot.mention(u);
    return u && u.username ? "@" + u.username : ((u && u.displayName) || "");
}
async function yetkiliMi(bot, ctx, izin) {
    if (bot.isOwner(ctx.user)) return true;
    if (typeof bot.getMemberPerms !== "function") return false;
    try {
        const p = await bot.getMemberPerms(ctx.roomKey, ctx.user.userKey);
        return !!p && (p.isOwner || p.isAdmin || p.perms.indexOf("administrator") >= 0 || p.perms.indexOf(izin) >= 0);
    } catch (_) { return false; }
}
const adresMi = (s) => /^https?:\/\/\S+$/i.test(s || "");
const kisalt = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

class Radyo extends VoxBot {
    constructor() {
        super();
        this.name = "radyo";
        this.version = "1.0.0";
        this.description = "Sesli odada internet radyosu ve ses adresi çalar.";
        this.prefix = "!";
        this.metinOdasi = null;   // son komutun yazıldığı oda (duyurular buraya)
        this.calan = null;        // { ad, adres, isteyen }
        this.bosZamanlayici = 0;

        this.command("katil", { description: "Bulunduğun sesli odaya gelir", aliases: ["katıl", "gel"], cooldown: 3, slash: true }, async (ctx) => {
            this.metinOdasi = ctx.roomKey;
            const oda = await this.kullaniciOdasi(ctx);
            if (!oda) return;
            if (this.voice.roomKey === oda) return ctx.reply("Zaten buradayım. 📻 !cal <adres> ile başlat.");
            try {
                const r = await this.voice.join(oda);
                ctx.reply(r.canSpeak ? "📻 Geldim. Çalmak için: !cal <adres ya da istasyon>"
                    : "Odaya girdim ama burada konuşma iznim yok; rolüme \"Konuş\" izni verilmeli.");
            } catch (e) {
                ctx.reply("Odaya giremedim: " + e.message);
            }
        });

        this.command("cal", { description: "Radyo istasyonu ya da ses adresi çalar", usage: "<adres | istasyon adı>", minArgs: 1, aliases: ["çal", "oynat"], cooldown: 3,
            // / menüsünde: istasyon listeden seçilir ya da adres yazılır (biri yeter).
            options: [
                { name: "istasyon", description: "Hazır istasyon", type: "string", choices: HAZIR.map((i) => ({ name: i.ad, value: i.ad })) },
                { name: "adres", description: "Ses adresi ya da kanalın kaydettiği istasyonun adı", type: "string", max_length: 500 },
            ] }, async (ctx) => {
            this.metinOdasi = ctx.roomKey;
            const istek = ctx.isInteraction ? String((ctx.options && (ctx.options.istasyon || ctx.options.adres)) || "").trim() : ctx.rawArgs.trim();
            if (!istek) return ctx.reply("Bir istasyon seç ya da adres yaz.", { ephemeral: true });
            const ist = this.istasyonBul(istek);
            const adres = ist ? ist.adres : istek;
            if (!adresMi(adres)) return ctx.reply("Bir http(s) adresi ya da kayıtlı istasyon adı yaz. Örnek: !cal https://ornek.com/yayin.mp3 · !istasyonlar");

            const oda = await this.kullaniciOdasi(ctx);
            if (!oda) return;
            if (this.voice.roomKey && this.voice.roomKey !== oda && this.voice.playing) {
                return ctx.reply("Şu an başka bir odada çalıyorum. Oraya gel ya da önce !dur yazın.");
            }
            try {
                if (this.voice.roomKey !== oda || !this.voice.connected) {
                    const r = await this.voice.join(oda);
                    if (!r.canSpeak) return ctx.reply("Bu odada konuşma iznim yok; rolüme \"Konuş\" izni verilmeli.");
                }
                await this.voice.play(adres);
                this.calan = { ad: ist ? ist.ad : kisalt(adres, 80), adres, isteyen: ctx.user.displayName };
                ctx.reply("▶️ Çalıyor: " + this.calan.ad + " (" + etiket(this, ctx.user) + ")");
            } catch (e) {
                ctx.reply("Çalamadım: " + e.message);
            }
        });

        this.command("dur", { description: "Çalanı durdurur", aliases: ["durdur", "stop"], slash: true }, async (ctx) => {
            if (!(await this.ayniOdadaMi(ctx))) return;
            this.calan = null;
            this.voice.stop();
            ctx.reply("⏹️ Durdu.");
        });

        this.command("ayril", { description: "Sesli odadan çıkar", aliases: ["ayrıl", "cik", "çık"], slash: true }, async (ctx) => {
            if (!this.voice.roomKey) return ctx.reply("Bir sesli odada değilim.");
            if (!(await this.ayniOdadaMi(ctx))) return;
            this.calan = null;
            this.voice.leave();
            ctx.reply("👋 Görüşürüz.");
        });

        this.command("ses", { description: "Ses düzeyi (%)", usage: "<0-200>", minArgs: 1,
            options: [{ name: "yuzde", description: "0 ile 200 arası", type: "integer", required: true, min: 0, max: 200 }] }, async (ctx) => {
            if (!(await this.ayniOdadaMi(ctx))) return;
            const n = parseInt(ctx.args[0].replace("%", ""), 10);
            if (isNaN(n) || n < 0 || n > 200) return ctx.reply("0 ile 200 arasında bir sayı yaz. Örnek: !ses 60");
            const v = this.voice.setVolume(n / 100);
            this.setState("ses", v, true);
            ctx.reply("🔊 Ses: %" + Math.round(v * 100));
        });

        this.command("calan", { description: "Şu an ne çalıyor", aliases: ["çalan", "np"], slash: true }, (ctx) => {
            const s = this.voice.state;
            if (!this.calan || !s.playing) return ctx.reply("Şu an bir şey çalmıyor.");
            ctx.reply("📻 " + this.calan.ad + " · isteyen: " + this.calan.isteyen + " · ses %" + Math.round(s.volume * 100));
        });

        this.command("istasyonlar", { description: "Hazır ve kayıtlı istasyonlar", aliases: ["radyolar"], slash: true }, (ctx) => {
            const kendi = Object.values(this.istasyonlar());
            ctx.reply("📻 Hazır istasyonlar (çalmak için !cal <ad>):\n" + HAZIR.map((i) => "• " + i.ad).join("\n")
                + (kendi.length ? "\n\n⭐ Kanalın istasyonları:\n" + kendi.map((i) => "• " + i.ad).join("\n")
                    : "\n\nKendi istasyonunu eklemek için: !istasyon ekle <ad> <adres>"));
        });

        this.command("istasyon", { description: "İstasyon ekler/siler (Üyeleri Taşı yetkisi)", usage: "ekle <ad> <adres> | sil <ad>", minArgs: 2 }, async (ctx) => {
            if (!(await yetkiliMi(this, ctx, "move_members"))) return ctx.reply("⛔ Bunun için \"Üyeleri Taşı\" yetkisi gerekli.");
            const islem = ctx.args[0].toLowerCase();
            const l = this.istasyonlar();
            if (islem === "ekle") {
                const adres = ctx.args[ctx.args.length - 1];
                const ad = ctx.args.slice(1, -1).join(" ").trim();
                if (!ad || !adresMi(adres)) return ctx.reply("Örnek: !istasyon ekle Lo-fi https://ornek.com/lofi.mp3");
                if (!l[ad.toLowerCase()] && Object.keys(l).length >= EN_COK_ISTASYON) return ctx.reply("En fazla " + EN_COK_ISTASYON + " istasyon kaydedilebilir.");
                l[ad.toLowerCase()] = { ad: kisalt(ad, 40), adres };
                this.setState("istasyonlar", l, true);
                return ctx.reply("✅ Eklendi: " + ad);
            }
            if (islem === "sil") {
                const ad = ctx.args.slice(1).join(" ").toLowerCase();
                if (!l[ad]) return ctx.reply("Böyle bir istasyon yok. !istasyonlar ile bak.");
                delete l[ad];
                this.setState("istasyonlar", l, true);
                return ctx.reply("🗑️ Silindi.");
            }
            ctx.reply("Kullanım: !istasyon ekle <ad> <adres> · !istasyon sil <ad>");
        });
    }

    istasyonlar() { return this.getState("istasyonlar") || {}; }

    /** Önce kanalın kaydettiği, sonra hazır istasyonlar; ad yazımı (büyük harf, boşluk, Türkçe harf) önemsiz. */
    istasyonBul(istek) {
        const k = anahtar(istek);
        if (!k) return null;
        const kendi = Object.values(this.istasyonlar()).find((i) => anahtar(i.ad) === k);
        if (kendi) return kendi;
        return HAZIR.find((i) => anahtar(i.ad) === k) || HAZIR.find((i) => anahtar(i.ad).replace(/(radio|fm)$/, "") === k) || null;
    }

    /** Komutu yazanın sesli odası; değilse uyarır ve null döner. */
    async kullaniciOdasi(ctx) {
        try {
            return await this.findUserVoiceRoom(ctx.user.userKey);
        } catch (_) {
            ctx.reply("Önce bir sesli odaya gir.");
            return null;
        }
    }

    /** Kontrol komutları yalnız botla aynı odadakilerden (ya da bot sahibinden). */
    async ayniOdadaMi(ctx) {
        if (!this.voice.roomKey || this.isOwner(ctx.user)) return true;
        let oda = null;
        try { oda = await this.findUserVoiceRoom(ctx.user.userKey); } catch (_) { }
        if (oda === this.voice.roomKey) return true;
        ctx.reply("Bunun için benimle aynı sesli odada olmalısın.");
        return false;
    }

    duyur(metin) { if (this.metinOdasi) this.sendMessage(metin, this.metinOdasi); }

    onReady() {
        const ses = this.getState("ses");
        if (typeof ses === "number") this.voice.setVolume(ses);
    }

    onVoiceEnd(e) {
        if (e.reason === "error") this.duyur("⚠️ Yayın kesildi: " + (e.error || "bilinmeyen hata"));
        else if (e.reason === "finished" && this.calan) this.duyur("⏹️ Bitti: " + this.calan.ad);
        if (e.reason !== "stopped") this.calan = null;
    }

    onVoiceLeave(e) {
        this.calan = null;
        if (e.reason === "kicked") this.duyur("Sesli odadan çıkarıldım.");
        else if (e.reason === "lost") this.duyur("⚠️ Ses bağlantım koptu. Tekrar !katil yazabilirsiniz.");
    }

    onVoiceSpeakChanged(e) {
        if (!e.canSpeak) { this.calan = null; this.duyur("🔇 Bu odada artık konuşma iznim yok."); }
    }

    // Odada kimse kalmazsa bir süre sonra çık (boşa yayın yapma).
    onVoiceRoomLeave(roomKey) {
        if (!this.voice.roomKey || roomKey !== this.voice.roomKey) return;
        this.getRoomUsers(roomKey).then((users) => {
            const insan = users.filter((u) => u.userKey !== this.userKey);
            if (insan.length || this.bosZamanlayici) return;
            this.bosZamanlayici = this.after(BOS_ODA_CIKIS_SN * 1000, () => {
                this.bosZamanlayici = 0;
                const oda = this.voice.roomKey;
                if (!oda) return;
                this.getRoomUsers(oda).then((u2) => {
                    if (u2.some((u) => u.userKey !== this.userKey)) return;
                    this.calan = null;
                    this.voice.leave();
                });
            });
        });
    }

    onVoiceRoomJoin(roomKey) {
        if (roomKey === this.voice.roomKey && this.bosZamanlayici) {
            this.cancel(this.bosZamanlayici);
            this.bosZamanlayici = 0;
        }
    }

    onCommand() { } // başka botların "!" komutlarına karışma
}

globalThis.bot_instance = new Radyo();
