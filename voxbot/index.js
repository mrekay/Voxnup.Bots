/// <reference path="../voxbot.d.ts" />
/*
 * VoxBot — Voxnup'ın resmi, hepsi bir arada botu.
 * Açık kaynak botların modüllerini tek botta toplar: Karşılama (Kapıcı), Moderasyon (Bekçi), Deprem,
 * Hatırlatıcı, Eğlence, Piyasa. Bir VoxBot örneği aynı anda birçok kanala hizmet eder; her kanal
 * modülleri kendisi açıp kapatır (/voxbot panel, Kanalı Yönet).
 *
 * Klasör botu: bots/voxbot/index.js + lib/ + moduller/ (Bot Manager 3.0+), kimlik bilgileri bots/voxbot.json.
 */

const Kapici = require("./moduller/kapici");
const Bekci = require("./moduller/bekci");
const Deprem = require("./moduller/deprem");
const Hatirlatici = require("./moduller/hatirlatici");
const Eglence = require("./moduller/eglence");
const Piyasa = require("./moduller/piyasa");

const YETKI = "manage_channel";
const YETKI_METNI = "⛔ Modül ayarları için \"Kanalı Yönet\" yetkisi gerekiyor.";

// Panel sırası. varsayilan: VoxBot kanala eklenince açık mı (kurulum isteyenler kapalı başlar).
const MODULLER = [
    { id: "kapici", ad: "Karşılama", emoji: "👋", aciklama: "yeni üyeleri karşılar", varsayilan: false, sinif: Kapici },
    { id: "bekci", ad: "Moderasyon", emoji: "🛡️", aciklama: "küfür/link/flood filtresi, uyarı, zaman aşımı", varsayilan: false, sinif: Bekci },
    { id: "deprem", ad: "Deprem", emoji: "🌍", aciklama: "Kandilli/AFAD deprem bildirimi", varsayilan: false, sinif: Deprem },
    { id: "hatirlatici", ad: "Hatırlatıcı", emoji: "⏰", aciklama: "hatırlatmalar ve etkinlikler", varsayilan: true, sinif: Hatirlatici },
    { id: "eglence", ad: "Eğlence", emoji: "🎲", aciklama: "zar, anket, bilgi yarışması, seviye", varsayilan: true, sinif: Eglence },
    { id: "piyasa", ad: "Piyasa", emoji: "💱", aciklama: "döviz, altın, kripto fiyatları", varsayilan: false, sinif: Piyasa },
];
const modulBilgisi = (id) => MODULLER.filter((m) => m.id === id)[0] || null;
// Yazılı komutta modül adı Türkçe ya da İngilizce harfle yazılabilir: "eğlence", "eglence", "karşılama", "kapici".
const sade = (s) => String(s || "").replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase()
    .replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").trim();
const modulBul = (yazi) => MODULLER.filter((m) => sade(m.id) === sade(yazi) || sade(m.ad) === sade(yazi))[0] || null;

class VoxBotResmi extends VoxBot {
    constructor() {
        super();
        this.name = "voxbot";
        this.version = "1.0.0";
        this.description = "Voxnup'ın resmi botu: karşılama, moderasyon, deprem, hatırlatıcı, eğlence, piyasa.";
        this.prefix = "!";
        // komut/takma ad -> sahibi (çakışma denetimi). Yazarak: /voxbot:panel · /voxbot:modul eglence kapat
        this.komutlar = { voxbot: "voxbot", panel: "voxbot", modul: "voxbot", "modül": "voxbot" };

        this.command("voxbot", {
            description: "VoxBot modül ayarları (Kanalı Yönet)",
            usage: "<panel | modul <ad> <ac|kapat>>",
            aliases: ["panel", "modul", "modül"],
            ephemeral: true,
            perm: YETKI,
            options: [
                { name: "panel", type: "subcommand", description: "Bu kanaldaki modülleri düğmelerle aç/kapat" },
                { name: "modul", type: "subcommand", description: "Bir modülü bu kanalda açar ya da kapatır", options: [
                    { name: "ad", type: "string", description: "Modül", required: true, choices: MODULLER.map((m) => ({ name: m.ad, value: m.id })) },
                    { name: "acik", type: "boolean", description: "Açık mı?", required: true },
                ] },
            ],
        }, async (ctx) => {
            if (!ctx.isInteraction && ctx.user && ctx.user.isBot) return;
            if (!ctx.channelKey) return ctx.reply("Modül ayarları yalnız bir kanal odasında yapılır. DM ve gruplarda bütün modüller açık.");
            // Yazılı biçimde SDK "perm" ile bakar; / menüsünde de sunucunun gizlemesine güvenmeden bakılır.
            if (ctx.isInteraction && !(await this.yetkili(ctx))) return ctx.reply(YETKI_METNI);
            // Yazılı biçimler: /voxbot:voxbot modul eglence kapat · /voxbot:modul eglence kapat · /voxbot:panel
            const argv = ctx.isInteraction ? [] : (sade(ctx.command) === "modul" ? ["modul"] : []).concat(ctx.args);
            const alt = ctx.isInteraction ? ctx.subcommand : sade(argv[0] || "panel");
            if (alt === "modul") {
                const m = ctx.isInteraction ? modulBilgisi(ctx.options.ad) : modulBul(argv[1]);
                if (!m) return ctx.reply("Modüller: " + MODULLER.map((x) => sade(x.ad)).join(", "));
                const acik = ctx.isInteraction ? !!ctx.options.acik : ["kapat", "kapali", "hayir", "off", "0"].indexOf(sade(argv[2])) < 0;
                const not = this.modulAyarla(ctx, m.id, acik);
                return ctx.reply(m.emoji + " " + m.ad + " bu kanalda " + (acik ? "açıldı." : "kapatıldı.") + (not ? "\n" + not : ""));
            }
            return ctx.reply(this.panel(ctx.channelKey));
        });

        // Panel: "voxbot:panel" (karşılama mesajındaki düğme) ve "voxbot:m:<modül>" (aç/kapat).
        this.component("voxbot", async (ctx) => {
            if (!ctx.channelKey) return ctx.reply("Bu panel yalnız kanal odasında çalışır.", { ephemeral: true });
            if (!(await this.yetkili(ctx))) return ctx.reply(YETKI_METNI, { ephemeral: true });
            const parca = ctx.customId.split(":");
            if (parca[1] === "panel") return ctx.reply(this.panel(ctx.channelKey), { ephemeral: true });
            const m = parca[1] === "m" ? modulBilgisi(parca[2]) : null;
            if (!m) return ctx.reply("Bu düğme artık geçerli değil.", { ephemeral: true });
            const acik = !this.modulAcik(ctx.channelKey, m.id);
            const not = this.modulAyarla(ctx, m.id, acik);
            await ctx.update(this.panel(ctx.channelKey));
            if (not) ctx.followUp(m.emoji + " " + m.ad + ": " + not, { ephemeral: true });
        });

        // Modüller en son: komutlarını ve düğmelerini bu örneğe kaydederler.
        this.moduller = MODULLER.map((m) => new m.sinif(this));
    }

    // ---------------------------------------------------------------- modül anahtarları (kanal başına)
    /** Kanal → { modülId: açık mı }. Kayıt yoksa varsayılanlar. */
    kanalModulleri(channelKey) {
        const kayit = (channelKey && this.getState(channelKey, "moduller")) || {};
        const sonuc = {};
        for (const m of MODULLER) sonuc[m.id] = kayit[m.id] === undefined ? m.varsayilan : !!kayit[m.id];
        return sonuc;
    }
    /** Modül bu kanalda açık mı? Kanal dışı (DM, grup) her zaman açık. */
    modulAcik(channelKey, id) {
        if (!channelKey) return true;
        return !!this.kanalModulleri(channelKey)[id];
    }
    /** Modülü açar/kapatır; açılınca modülün kurulum notunu döner. */
    modulAyarla(ctx, id, acik) {
        const ayar = this.kanalModulleri(ctx.channelKey);
        ayar[id] = acik;
        this.setState(ctx.channelKey, ayar, true, "moduller");
        if (!acik) return "";
        const modul = this.modul(id);
        try {
            return modul && typeof modul.modulAcildi === "function" ? modul.modulAcildi(ctx) || "" : "";
        } catch (e) {
            console.error(id + " açılırken: " + e.message);
            return "";
        }
    }
    modul(id) { return (this.moduller || []).filter((m) => m.id === id)[0] || null; }

    async yetkili(ctx) { return this.isOwner(ctx.user) || this.hasPerm(ctx, YETKI); }

    panel(channelKey) {
        const ayar = this.kanalModulleri(channelKey);
        const dugmeler = MODULLER.map((m) => new ButtonBuilder().setCustomId("voxbot:m:" + m.id)
            .setLabel(m.ad + (ayar[m.id] ? " ✓" : "")).setEmoji(m.emoji)
            .setStyle(ayar[m.id] ? ButtonStyle.Success : ButtonStyle.Secondary));
        return {
            content: "⚙️ VoxBot · bu kanaldaki modüller (dokunarak aç/kapat)\n" +
                MODULLER.map((m) => (ayar[m.id] ? "✅ " : "▫️ ") + m.ad + " — " + m.aciklama).join("\n"),
            components: [
                new ActionRowBuilder().addComponents(dugmeler.slice(0, 3)),
                new ActionRowBuilder().addComponents(dugmeler.slice(3)),
            ],
        };
    }

    /** Modüller arasında komut adı çakışmasını kayıtta yakalar (sonradan eklenen komut eskisini sessizce ezmesin). */
    komutSahibi(name, options, modulId) {
        const adlar = [String(name).toLowerCase()].concat(((options && options.aliases) || []).map((a) => String(a).toLowerCase()));
        for (const ad of adlar) {
            if (this.komutlar[ad] && this.komutlar[ad] !== modulId) {
                throw new Error("Komut adı çakışıyor: " + ad + " (" + modulId + " / " + this.komutlar[ad] + ")");
            }
            this.komutlar[ad] = modulId;
        }
    }

    // ---------------------------------------------------------------- olaylar → açık modüller
    /** Olayı, verilen kanalda açık olan ve işleyicisi bulunan modüllere iletir. */
    dagit(olay, channelKey, args) {
        for (const m of this.moduller) {
            if (typeof m[olay] !== "function" || !this.modulAcik(channelKey, m.id)) continue;
            try {
                const r = m[olay].apply(m, args);
                if (r && typeof r.then === "function") r.then(null, (e) => console.error(m.id + "." + olay + ": " + (e && e.message || e)));
            } catch (e) {
                console.error(m.id + "." + olay + ": " + (e && e.message || e));
            }
        }
    }

    onReady(info) {
        // Zamanlayıcılar (deprem denetimi, hatırlatma, piyasa özeti) modülün kendi onReady'sinde kurulur;
        // kanal kapısı gönderim anında uygulanır.
        for (const m of this.moduller) {
            if (typeof m.onReady !== "function") continue;
            try {
                const r = m.onReady(info || {});
                if (r && typeof r.then === "function") r.then(null, (e) => console.error(m.id + ".onReady: " + (e && e.message || e)));
            } catch (e) {
                console.error(m.id + ".onReady: " + e.message);
            }
        }
        if (!info || !info.reconnected) console.info("VoxBot hazır: " + this.moduller.map((m) => m.id).join(", "));
    }

    onMessage(text, user, roomKey, channelKey, msg) {
        // Kendi mesajları SDK'dan zaten gelmez (VoxBot hesabı aynı zamanda sistem duyurularını gönderir).
        // Sistem mesajlarına ve bot hesaplarına hiçbir modül kendiliğinden dokunmaz.
        if (!user || user.isBot || this.isSelfMessage(user) || (msg && msg.isSystem)) return;
        this.dagit("onMessage", channelKey, [text, user, roomKey, channelKey, msg]);
    }

    onMemberJoined(info) {
        if (!info || !info.user || info.user.isBot || this.isSelfMessage(info.user)) return;
        this.dagit("onMemberJoined", info.channelKey, [info]);
    }

    /** Yazılı komut bulunamadı: "!" önekli başka botların komutlarına karışma; /voxbot: biçimine yardım öner. */
    onCommand(command, args, roomKey, channelKey, user, ctx) {
        if (!user || user.isBot) return;
        const yazi = ctx && ctx.message && ctx.message.text ? String(ctx.message.text) : "";
        if (yazi.charAt(0) === "/") ctx.reply("❓ Bilinmeyen komut: " + command + ". Komutlar için /voxbot:yardim");
    }

    async onAddedToChannel(channelKey, channelName, by) {
        if (!channelKey) return;
        const oda = await this.karsilamaOdasi(channelKey);
        if (!oda) return console.warn("Kanala eklendim ama yazabileceğim oda bulamadım: " + (channelName || channelKey));
        const ayar = this.kanalModulleri(channelKey);
        const liste = (l) => (l.length > 1 ? l.slice(0, -1).join(", ") + " ve " + l[l.length - 1] : l.join(""));
        const aciklar = MODULLER.filter((m) => ayar[m.id]).map((m) => m.ad);
        const kapalilar = MODULLER.filter((m) => !ayar[m.id]).map((m) => m.ad);
        this.sendMessage({
            content: "👋 Merhaba" + (channelName ? " " + channelName : "") + "! Ben VoxBot, Voxnup'ın resmi botuyum.\n" +
                (aciklar.length ? liste(aciklar) + " açık." : "Bütün modüller kapalı.") +
                (kapalilar.length ? " " + liste(kapalilar) + " kapalı (kurulum ister)." : "") + "\n" +
                "Kanal yöneticileri modülleri /voxbot panel ile ya da aşağıdaki düğmeyle açıp kapatabilir.",
            components: [new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("voxbot:panel").setLabel("Modülleri yönet").setStyle(ButtonStyle.Primary).setEmoji("⚙️"))],
        }, oda).catch((e) => console.warn("Karşılama mesajı gönderilemedi: " + e.message));
    }

    /** Kanalın karşılama odası; yoksa botun yazabildiği ilk yazı odası. */
    async karsilamaOdasi(channelKey) {
        let kanal;
        try { kanal = await this.getChannel(channelKey); } catch (e) { return null; }
        if (!kanal) return null;
        const yazi = (kanal.rooms || []).filter((r) => r.type === "text" && !r.parentRoomKey)
            .sort((a, b) => a.position - b.position);
        const yazabilir = (r) => !r.perms || !r.perms.length || r.perms.indexOf("send_messages") >= 0;
        const karsilama = kanal.welcomeRoomKey && yazi.filter((r) => r.roomKey === kanal.welcomeRoomKey)[0];
        if (karsilama && yazabilir(karsilama)) return karsilama.roomKey;
        const ilk = yazi.filter(yazabilir)[0];
        return ilk ? ilk.roomKey : null;
    }

    onServerError(info) {
        if (info.action === "msg_delete" || info.action === "message.delete") console.warn("Mesaj silinemedi: botun rolüne \"Mesajları Yönet\" izni ver.");
        else console.warn("Sunucu reddetti (" + info.action + "): " + info.message);
    }
}

globalThis.bot_instance = new VoxBotResmi();
