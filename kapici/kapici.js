/// <reference path="./voxbot.d.ts" />
/*
 * Kapıcı — Voxnup açık kaynak botu (MIT)
 * Kanala katılan yeni üyeyi seçtiğin odada karşılar, istersen özelden kuralları gönderir.
 *
 * Kurulum: bu dosyayı ve kapici.json'u Bot Manager'ın bots/ klasörüne koy, `bot start kapici`.
 * Kanalda, karşılamanın yazılacağı odada:  /kapici:kur
 * Komutlar için:  /kapici:yardim
 *
 * Gerekli: Bot Manager 2.1+, botun kanalda "Mesaj Gönder" ve (etiket için) "Kullanıcıları Etiketle" izni.
 */

// ---------------------------------------------------------------- ortak yardımcılar
// Her bot tek dosya olsun diye diğer botlarda da aynı blok bulunur.
function etiket(bot, u) {
    if (typeof bot.mention === "function") return bot.mention(u);
    return u && u.username ? "@" + u.username : ((u && u.nickname) || "yeni üye");
}
async function yetkiliMi(bot, ctx, izin) {
    if (bot.isOwner(ctx.user)) return true;
    if (typeof bot.getMemberPerms !== "function") return false;
    try {
        const p = await bot.getMemberPerms(ctx.roomKey, ctx.user.userKey);
        return !!p && (p.isOwner || p.isAdmin || p.perms.indexOf("administrator") >= 0 || p.perms.indexOf(izin) >= 0);
    } catch (_) { return false; }
}
function kanalGerekli(ctx) {
    if (ctx.channelKey) return true;
    ctx.reply("Bu komut yalnız bir kanal odasında çalışır.");
    return false;
}

// ---------------------------------------------------------------- bot
const VARSAYILAN_MESAJ = "👋 Hoş geldin {etiket}! Kendini tanıtmayı unutma, iyi sohbetler.";
const TEKRAR_SURESI_MS = 10 * 60 * 1000; // aynı kişi 10 dk içinde çıkıp girerse tekrar karşılama

class Kapici extends VoxBot {
    constructor() {
        super();
        this.name = "kapici";
        this.version = "1.0.0";
        this.description = "Yeni üyeleri karşılar, kuralları özelden gönderir.";
        this.prefix = null; // komutlar: /kapici:komut
        this.sonKarsilama = new Map(); // channelKey|userKey -> zaman

        const yonetici = (fn) => async (ctx) => {
            if (!kanalGerekli(ctx)) return;
            if (!await yetkiliMi(this, ctx, "manage_channel")) return ctx.reply("⛔ Bu ayar için \"Kanalı Yönet\" yetkisi gerekiyor.");
            return fn(ctx);
        };

        this.command("kur", { description: "Karşılamayı bu odada açar", usage: "[mesaj]" }, yonetici((ctx) => {
            const ayar = this.ayar(ctx.channelKey) || { mesaj: VARSAYILAN_MESAJ, dm: "" };
            ayar.oda = ctx.roomKey;
            ayar.aktif = true;
            if (ctx.rawArgs) ayar.mesaj = ctx.rawArgs;
            this.kaydet(ctx.channelKey, ayar);
            ctx.reply("✅ Karşılama bu odada açıldı.\nMesaj: " + ayar.mesaj + "\nDeğiştirmek için: /" + this.name + ":mesaj <metin>  ({etiket}, {ad} kullanılabilir)");
        }));

        this.command("mesaj", { description: "Karşılama mesajını değiştirir", usage: "<metin>", minArgs: 1 }, yonetici((ctx) => {
            const ayar = this.ayar(ctx.channelKey);
            if (!ayar) return ctx.reply("Önce /" + this.name + ":kur ile karşılama odasını seç.");
            ayar.mesaj = ctx.rawArgs.slice(0, 1000);
            this.kaydet(ctx.channelKey, ayar);
            ctx.reply("✅ Karşılama mesajı güncellendi. Önizleme için /" + this.name + ":onizle");
        }));

        this.command("dm", { description: "Yeni üyeye özelden gidecek mesaj (kurallar vb.)", usage: "<metin | kapat>", minArgs: 1 }, yonetici((ctx) => {
            const ayar = this.ayar(ctx.channelKey);
            if (!ayar) return ctx.reply("Önce /" + this.name + ":kur ile karşılama odasını seç.");
            const kapat = ctx.rawArgs.trim().toLowerCase() === "kapat";
            ayar.dm = kapat ? "" : ctx.rawArgs.slice(0, 2000);
            this.kaydet(ctx.channelKey, ayar);
            ctx.reply(kapat ? "✅ Özel mesaj kapatıldı." : "✅ Yeni üyelere özelden bu mesaj gidecek.");
        }));

        this.command("kapat", { description: "Karşılamayı durdurur" }, yonetici((ctx) => {
            const ayar = this.ayar(ctx.channelKey);
            if (!ayar) return ctx.reply("Bu kanalda karşılama zaten kurulu değil.");
            ayar.aktif = false;
            this.kaydet(ctx.channelKey, ayar);
            ctx.reply("⏸️ Karşılama durduruldu. Tekrar açmak için /" + this.name + ":ac");
        }));

        this.command("ac", { description: "Durdurulan karşılamayı açar" }, yonetici((ctx) => {
            const ayar = this.ayar(ctx.channelKey);
            if (!ayar) return ctx.reply("Önce /" + this.name + ":kur");
            ayar.aktif = true;
            this.kaydet(ctx.channelKey, ayar);
            ctx.reply("▶️ Karşılama açıldı.");
        }));

        this.command("onizle", { description: "Karşılama mesajını sana göre gösterir" }, (ctx) => {
            if (!kanalGerekli(ctx)) return;
            const ayar = this.ayar(ctx.channelKey);
            if (!ayar) return ctx.reply("Bu kanalda karşılama kurulu değil.");
            ctx.reply(this.doldur(ayar.mesaj, ctx.user) + (ayar.dm ? "\n\n(Özel mesaj da açık.)" : ""));
        });

        this.command("durum", { description: "Bu kanaldaki karşılama ayarları" }, (ctx) => {
            if (!kanalGerekli(ctx)) return;
            const ayar = this.ayar(ctx.channelKey);
            if (!ayar) return ctx.reply("Bu kanalda karşılama kurulu değil. Kurmak için /" + this.name + ":kur");
            ctx.reply("Karşılama: " + (ayar.aktif ? "açık" : "kapalı") + "\nOda: " + (ayar.oda === ctx.roomKey ? "bu oda" : "başka bir oda") +
                "\nÖzel mesaj: " + (ayar.dm ? "açık" : "kapalı"));
        });
    }

    ayar(channelKey) { return this.getState(channelKey, "kanallar"); }
    kaydet(channelKey, ayar) { this.setState(channelKey, ayar, true, "kanallar"); }

    doldur(metin, user) {
        return metin
            .split("{etiket}").join(etiket(this, user))
            .split("{ad}").join((user && user.displayName) || "yeni üye");
    }

    onChannelJoin(channelKey, channelName, user) {
        if (!user || this.isSelfMessage(user)) return;
        const ayar = this.ayar(channelKey);
        if (!ayar || !ayar.aktif || !ayar.oda) return;

        const anahtar = channelKey + "|" + user.userKey;
        const simdi = Date.now();
        if (simdi - (this.sonKarsilama.get(anahtar) || 0) < TEKRAR_SURESI_MS) return;
        this.sonKarsilama.set(anahtar, simdi);
        if (this.sonKarsilama.size > 5000) this.sonKarsilama.clear();

        this.sendMessage(this.doldur(ayar.mesaj, user), ayar.oda);
        if (ayar.dm) this.sendDirectMessage(user.userKey, this.doldur(ayar.dm, user));
    }

    onReady() { console.info("Kapıcı hazır. Kurulu kanal sayısı: " + this.stateKeys("kanallar").length); }

    onServerError(info) { console.warn("Sunucu reddetti (" + info.action + "): " + info.message); }
}

globalThis.bot_instance = new Kapici();
