/// <reference path="./voxbot.d.ts" />
/*
 * Bekçi — Voxnup açık kaynak moderasyon botu (MIT)
 * Küfür, link, flood ve BÜYÜK HARF filtresi; uyarı sayacı; sınıra gelen üyeye zaman aşımı.
 *
 * Kanalda (/ menüsünden):  /bekci ac      → filtreleri bu kanalda açar
 *                          /bekci panel   → filtreleri düğmelerle aç/kapat, ceza seç
 *                          /sustur, /coz, /uyarilar, /affet
 * Mesaja sağ tık → Uygulamalar → "Uyar ve sil".  Yazarak da olur: /bekci:ac · /bekci:yardim
 *
 * Botun kanal rolünde gerekenler: "Mesajları Yönet" (silmek için), "Üyelere Zaman Aşımı Uygula"
 * (ceza için). Bot, cezalandıracağı kişiden üst rütbede olmalı. Bot Manager 3.0+.
 */

// ---------------------------------------------------------------- filtreler
// Kelimeler normalleştirilmiş hâlde (küçük harf, leet → harf, tekrar eden harf teke inmiş).
// TAM: yalnız kelimenin kendisi; KOK: bu kökle başlayan kelimeler.
const KUFUR_TAM = ["amk", "aq", "amq", "oc", "oç", "piç", "pic", "göt", "mk", "sg", "siktir"];
const KUFUR_KOK = ["orospu", "orosbu", "sikerim", "sikeyim", "siktiğ", "sikik", "sikiş", "yarak", "yarrak",
    "amına", "amina", "amcık", "pezevenk", "kahpe", "yavşak", "gavat", "ibne", "götveren", "anan sik", "ananı sik"];
const LEET = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "€": "e" };

function normallestir(metin) {
    let s = metin.replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase();
    s = s.replace(/[013457@$€]/g, (c) => LEET[c]);
    s = s.replace(/[.\-_*~|]+/g, "");          // a.m.k, s-i-k
    s = s.replace(/(.)\1{2,}/g, "$1");          // siiiiktir → siktir
    return s;
}
function kufurBul(metin, ekKelimeler) {
    const n = normallestir(metin);
    const kelimeler = n.split(/[^a-zçğıöşü]+/).filter(Boolean);
    for (const k of kelimeler) {
        if (KUFUR_TAM.indexOf(k) >= 0) return k;
        for (const kok of KUFUR_KOK) if (kok.indexOf(" ") < 0 && k.indexOf(kok) === 0) return kok;
        for (const e of ekKelimeler) if (k === e || (e.length >= 4 && k.indexOf(e) === 0)) return e;
    }
    for (const kok of KUFUR_KOK) if (kok.indexOf(" ") > 0 && n.indexOf(kok) >= 0) return kok;
    return null;
}
const LINK_RE = /(https?:\/\/[^\s]+|www\.[^\s]+|\b[a-z0-9-]+\.(com|net|org|gg|io|tr|xyz|me|ru|ly|co)(\/[^\s]*)?\b)/gi;
function yasakLinkBul(metin, izinliler) {
    const linkler = metin.match(LINK_RE) || [];
    for (const l of linkler) {
        const alan = l.replace(/^https?:\/\//i, "").replace(/^www\./i, "").split(/[/?#]/)[0].toLowerCase();
        const izinli = izinliler.some((d) => alan === d || alan.slice(-(d.length + 1)) === "." + d);
        if (!izinli) return alan;
    }
    return null;
}
function buyukHarfMi(metin) {
    const harfler = metin.replace(/[^A-Za-zÇĞİÖŞÜçğıöşü]/g, "");
    if (harfler.length < 12) return false;
    const buyuk = harfler.replace(/[^A-ZÇĞİÖŞÜ]/g, "").length;
    return buyuk / harfler.length > 0.7;
}

const FILTRELER = [
    { ad: "kufur", etiket: "Küfür" },
    { ad: "link", etiket: "Link" },
    { ad: "flood", etiket: "Flood" },
    { ad: "buyukharf", etiket: "Büyük harf" },
];
// Paneldeki ceza seçenekleri: "uyarı-dakika"
const CEZALAR = [
    { deger: "3-0", ad: "Ceza yok, yalnız uyarı" },
    { deger: "3-10", ad: "3 uyarıda 10 dk" },
    { deger: "3-60", ad: "3 uyarıda 1 saat" },
    { deger: "5-10", ad: "5 uyarıda 10 dk" },
    { deger: "5-60", ad: "5 uyarıda 1 saat" },
    { deger: "3-1440", ad: "3 uyarıda 1 gün" },
];
const ISLEMLER = [{ name: "Ekle", value: "ekle" }, { name: "Sil", value: "sil" }, { name: "Liste", value: "liste" }];

const VARSAYILAN = {
    aktif: true,
    kufur: true, link: false, flood: true, buyukharf: false,
    kelimeler: [], izinliSiteler: ["voxnup.com", "youtube.com", "youtu.be"],
    uyariSiniri: 3, cezaDakika: 10, logOda: "",
};
const MOD = "manage_messages";
const CEZA = "timeout_members";

class Bekci extends VoxBot {
    constructor() {
        super();
        this.name = "bekci";
        this.version = "1.1.0";
        this.description = "Küfür/link/flood filtresi, uyarı ve zaman aşımı.";
        this.prefix = null;
        this.akis = new Map();      // flood: roomKey|userKey -> [{t, metin}]
        this.izinOnbellek = new Map(); // channelKey|userKey -> {muaf, t}

        // --- yazılı komutlar (/bekci:komut). perm: SDK yetkiyi sorar, yoksa "yetkin yok" der.
        this.command("ac", { description: "Bekçiyi bu kanalda açar", perm: MOD }, (ctx) => this.acKapat(ctx, true));
        this.command("kapat", { description: "Bekçiyi bu kanalda durdurur", perm: MOD }, (ctx) => this.acKapat(ctx, false));
        this.command("durum", { description: "Ayarları gösterir" }, (ctx) => this.durum(ctx));
        this.command("filtre", { description: "Bir filtreyi açar/kapatır", usage: "<kufur|link|flood|buyukharf> <ac|kapat>", minArgs: 2, perm: MOD },
            (ctx) => this.filtre(ctx, ctx.args[0], ctx.args[1].toLowerCase() !== "kapat"));
        this.command("kelime", { description: "Yasaklı kelime listesi", usage: "<ekle|sil|liste> [kelime]", minArgs: 1, perm: MOD },
            (ctx) => this.kelime(ctx, ctx.args[0], ctx.args[1]));
        this.command("site", { description: "Link filtresinde izinli siteler", usage: "<ekle|sil|liste> [alan adı]", minArgs: 1, perm: MOD },
            (ctx) => this.site(ctx, ctx.args[0], ctx.args[1]));
        this.command("ceza", { description: "Kaç uyarıda kaç dakika zaman aşımı (0 = ceza yok)", usage: "<uyarı sayısı> <dakika>", minArgs: 2, perm: CEZA },
            (ctx) => this.ceza(ctx, parseInt(ctx.args[0]), parseInt(ctx.args[1])));
        this.command("log", { description: "Bekçi kayıtlarını bu odaya yazar (tekrar yazınca kapanır)", perm: MOD }, (ctx) => this.log(ctx));

        // --- / menüsü: ayarlar tek komutta (Mesajları Yönet), yanıtlar yalnız kullanana
        this.command("bekci", {
            description: "Bekçi filtre ayarları",
            hidden: true,
            ephemeral: true,
            perm: MOD,
            options: [
                { name: "panel", type: "subcommand", description: "Filtreleri düğmelerle aç/kapat, ceza seç" },
                { name: "ac", type: "subcommand", description: "Bekçiyi bu kanalda açar" },
                { name: "kapat", type: "subcommand", description: "Bekçiyi bu kanalda durdurur" },
                { name: "filtre", type: "subcommand", description: "Bir filtreyi açar/kapatır", options: [
                    { name: "ad", type: "string", description: "Filtre", required: true, choices: FILTRELER.map((f) => ({ name: f.etiket, value: f.ad })) },
                    { name: "acik", type: "boolean", description: "Açık mı?", required: true },
                ] },
                { name: "kelime", type: "subcommand", description: "Ek yasaklı kelimeler", options: [
                    { name: "islem", type: "string", description: "İşlem", required: true, choices: ISLEMLER },
                    { name: "kelime", type: "string", description: "Kelime", max_length: 50 },
                ] },
                { name: "site", type: "subcommand", description: "Link filtresinde izinli siteler", options: [
                    { name: "islem", type: "string", description: "İşlem", required: true, choices: ISLEMLER },
                    { name: "alan", type: "string", description: "Alan adı, ör. github.com", max_length: 100 },
                ] },
                { name: "ceza", type: "subcommand", description: "Kaç uyarıda kaç dakika zaman aşımı", options: [
                    { name: "uyari", type: "integer", description: "Uyarı sayısı", required: true, min: 1, max: 20 },
                    { name: "dakika", type: "integer", description: "Zaman aşımı (dk, 0 = ceza yok)", required: true, min: 0, max: 10080 },
                ] },
                { name: "log", type: "subcommand", description: "Kayıtları bu odaya yazar (tekrar seçince kapanır)" },
            ],
        }, async (ctx) => {
            const alt = ctx.isInteraction ? ctx.subcommand : String(ctx.args[0] || "").toLowerCase();
            const o = ctx.options || {};
            const a = ctx.isInteraction ? null : ctx.args.slice(1);
            if (alt === "ac" || alt === "kapat") return this.acKapat(ctx, alt === "ac");
            if (alt === "filtre") return this.filtre(ctx, a ? a[0] : o.ad, a ? a[1] !== "kapat" : !!o.acik);
            if (alt === "kelime") return this.kelime(ctx, a ? a[0] : o.islem, a ? a[1] : o.kelime);
            if (alt === "site") return this.site(ctx, a ? a[0] : o.islem, a ? a[1] : o.alan);
            if (alt === "ceza") {
                if (!(await this.yetkili(ctx, CEZA))) return ctx.reply("⛔ Ceza ayarı için \"Üyelere Zaman Aşımı Uygula\" yetkisi gerekiyor.");
                return this.ceza(ctx, a ? parseInt(a[0]) : o.uyari, a ? parseInt(a[1]) : o.dakika);
            }
            if (alt === "log") return this.log(ctx);
            return this.durum(ctx);
        });

        // --- üye komutları (yazılı ve / menüsü ortak; / menüsünde kişi seçilir)
        const kisi = { name: "kişi", type: "user", description: "Üye", required: true };
        this.command("uyarilar", { description: "Bir üyenin uyarı sayısı", usage: "@kullanıcı", minArgs: 1, perm: MOD, ephemeral: true, options: [kisi] }, (ctx) => {
            const h = this.hedef(ctx);
            if (!h) return ctx.reply("Kişiyi @ ile etiketle.");
            ctx.reply(h.ad + ": " + this.uyariSayisi(ctx.channelKey, h.key) + " uyarı");
        });
        this.command("affet", { description: "Uyarıları sıfırlar", usage: "@kullanıcı", minArgs: 1, perm: MOD, options: [kisi] }, (ctx) => {
            const h = this.hedef(ctx);
            if (!h) return ctx.reply("Kişiyi @ ile etiketle.");
            this.deleteState(ctx.channelKey + "|" + h.key, "uyarilar");
            ctx.reply("🕊️ " + h.ad + " için uyarılar sıfırlandı.");
        });
        this.command("sustur", {
            description: "Zaman aşımı uygular", usage: "@kullanıcı <dakika> [sebep]", minArgs: 2, perm: CEZA,
            options: [kisi,
                { name: "dakika", type: "integer", description: "Süre (dk)", required: true, min: 1, max: 10080 },
                { name: "sebep", type: "string", description: "Sebep (denetim kaydına yazılır)", max_length: 200 }],
        }, async (ctx) => {
            const h = this.hedef(ctx);
            const dk = ctx.isInteraction ? ctx.options.dakika : parseInt(ctx.args[1]);
            const sebep = (ctx.isInteraction ? ctx.options.sebep : ctx.args.slice(2).join(" ")) || "Moderatör kararı";
            if (!h || !(dk > 0)) return ctx.reply("Kullanım: /sustur kişi dakika [sebep]");
            const hata = await this.zamanAsimi(ctx.channelKey, ctx.roomKey, h.key, dk, sebep);
            if (hata) return ctx.reply("Susturulamadı: " + hata, { ephemeral: true });
            ctx.reply("🔇 " + h.ad + " " + dk + " dk susturuldu.");
            this.logla(ctx.channelKey, "🔇 " + ctx.user.displayName + " → " + h.ad + " " + dk + " dk susturdu (" + sebep + ").");
        });
        this.command("coz", { description: "Zaman aşımını kaldırır", usage: "@kullanıcı", minArgs: 1, aliases: ["çöz"], perm: CEZA, options: [kisi] }, async (ctx) => {
            const h = this.hedef(ctx);
            if (!h) return ctx.reply("Kişiyi @ ile etiketle.");
            const hata = await this.zamanAsimi(ctx.channelKey, ctx.roomKey, h.key, 0, "");
            if (hata) return ctx.reply("Kaldırılamadı: " + hata, { ephemeral: true });
            ctx.reply("🔊 " + h.ad + " artık yazabilir.");
        });

        // --- mesaja sağ tık → Uygulamalar
        this.contextMenu("message", "Uyar ve sil", { ephemeral: true, requiredPerms: [MOD] }, async (ctx) => {
            const m = ctx.targetMessage;
            if (!m || !ctx.channelKey) return ctx.reply("Bu mesaj bulunamadı.");
            if (m.user && this.isSelfMessage(m.user)) return ctx.reply("Kendi mesajımı uyaramam.");
            await this.cezalandir(m, "moderatör uyarısı (" + ctx.user.displayName + ")", m.text);
            ctx.reply("✅ Mesaj silindi, " + (m.user ? m.user.displayName : "üye") + " uyarıldı.");
        });

        // --- panel düğmeleri ve ceza menüsü
        this.component("bekci", async (ctx) => {
            if (!ctx.channelKey) return ctx.reply("Bu panel yalnız kanal odasında çalışır.", { ephemeral: true });
            const parca = ctx.customId.split(":");
            const izin = parca[1] === "ceza" ? CEZA : MOD;
            if (!(await this.yetkili(ctx, izin))) return ctx.reply("⛔ Bu ayar için yetkin yok.", { ephemeral: true });
            const a = this.ayarVeyaYeni(ctx.channelKey);
            if (parca[1] === "f" && FILTRELER.some((f) => f.ad === parca[2])) a[parca[2]] = !a[parca[2]];
            else if (parca[1] === "aktif") a.aktif = !a.aktif;
            else if (parca[1] === "log") a.logOda = a.logOda === ctx.roomKey ? "" : ctx.roomKey;
            else if (parca[1] === "ceza" && ctx.values[0]) {
                const [u, d] = ctx.values[0].split("-").map(Number);
                a.uyariSiniri = u; a.cezaDakika = d;
            }
            this.kaydet(ctx.channelKey, a);
            return ctx.update(this.panel(a, ctx.roomKey));
        });
    }

    // ---------------------------------------------------------------- ayar işlemleri
    kanalGerekli(ctx) {
        if (ctx.channelKey) return true;
        ctx.reply("Bu komut yalnız bir kanal odasında çalışır.");
        return false;
    }
    async yetkili(ctx, izin) { return this.isOwner(ctx.user) || this.hasPerm(ctx, izin); }
    acKapat(ctx, ac) {
        if (!this.kanalGerekli(ctx)) return;
        const a = ac ? this.ayarVeyaYeni(ctx.channelKey) : this.ayar(ctx.channelKey);
        if (!a) return ctx.reply("Bekçi bu kanalda zaten kapalı.");
        a.aktif = ac;
        this.kaydet(ctx.channelKey, a);
        if (!ac) return ctx.reply("⏸️ Bekçi durduruldu.");
        const p = this.panel(a, ctx.roomKey);
        p.content = "🛡️ Bekçi bu kanalda açık.\n" + p.content;
        return ctx.reply(p);
    }
    durum(ctx) {
        if (!this.kanalGerekli(ctx)) return;
        const a = this.ayar(ctx.channelKey);
        if (!a) return ctx.reply("Bekçi bu kanalda kurulu değil. Açmak için /bekci ac");
        return ctx.reply(this.panel(a, ctx.roomKey));
    }
    filtre(ctx, ad, acik) {
        if (!this.kanalGerekli(ctx)) return;
        ad = String(ad || "").toLowerCase().replace("ü", "u").replace("ö", "o");
        const f = FILTRELER.filter((x) => x.ad === ad)[0];
        if (!f) return ctx.reply("Filtreler: " + FILTRELER.map((x) => x.ad).join(", "));
        const a = this.ayarVeyaYeni(ctx.channelKey);
        a[ad] = acik;
        this.kaydet(ctx.channelKey, a);
        return ctx.reply("✅ " + f.etiket + ": " + (acik ? "açık" : "kapalı") + (a.aktif ? "" : " (Bekçi bu kanalda kapalı; açmak için /bekci ac)"));
    }
    kelime(ctx, islem, kelime) {
        if (!this.kanalGerekli(ctx)) return;
        const a = this.ayarVeyaYeni(ctx.channelKey);
        islem = String(islem || "").toLowerCase();
        kelime = kelime ? normallestir(String(kelime)) : "";
        if (islem === "liste") return ctx.reply(a.kelimeler.length ? "Ek yasaklı kelimeler: " + a.kelimeler.join(", ") : "Ek yasaklı kelime yok (yerleşik liste her zaman açık).");
        if (!kelime) return ctx.reply("Kelime yaz: /bekci kelime " + islem + " <kelime>");
        if (islem === "ekle") { if (a.kelimeler.indexOf(kelime) < 0) a.kelimeler.push(kelime); }
        else if (islem === "sil") a.kelimeler = a.kelimeler.filter((k) => k !== kelime);
        else return ctx.reply("ekle, sil ya da liste");
        this.kaydet(ctx.channelKey, a);
        return ctx.reply("✅ Liste güncellendi (" + a.kelimeler.length + " kelime).");
    }
    site(ctx, islem, alan) {
        if (!this.kanalGerekli(ctx)) return;
        const a = this.ayarVeyaYeni(ctx.channelKey);
        islem = String(islem || "").toLowerCase();
        alan = String(alan || "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
        if (islem === "liste") return ctx.reply("İzinli siteler: " + (a.izinliSiteler.join(", ") || "yok"));
        if (!alan) return ctx.reply("Alan adı yaz, ör. /bekci site ekle github.com");
        if (islem === "ekle") { if (a.izinliSiteler.indexOf(alan) < 0) a.izinliSiteler.push(alan); }
        else if (islem === "sil") a.izinliSiteler = a.izinliSiteler.filter((d) => d !== alan);
        else return ctx.reply("ekle, sil ya da liste");
        this.kaydet(ctx.channelKey, a);
        return ctx.reply("✅ İzinli siteler: " + a.izinliSiteler.join(", "));
    }
    ceza(ctx, uyari, dakika) {
        if (!this.kanalGerekli(ctx)) return;
        const a = this.ayarVeyaYeni(ctx.channelKey);
        a.uyariSiniri = Math.min(Math.max(uyari || 3, 1), 20);
        a.cezaDakika = Math.min(Math.max(dakika || 0, 0), 7 * 24 * 60);
        this.kaydet(ctx.channelKey, a);
        return ctx.reply(a.cezaDakika ? "✅ " + a.uyariSiniri + " uyarıda " + a.cezaDakika + " dk zaman aşımı." : "✅ Ceza kapalı, yalnız uyarı verilecek.");
    }
    log(ctx) {
        if (!this.kanalGerekli(ctx)) return;
        const a = this.ayarVeyaYeni(ctx.channelKey);
        a.logOda = a.logOda === ctx.roomKey ? "" : ctx.roomKey;
        this.kaydet(ctx.channelKey, a);
        return ctx.reply(a.logOda ? "📝 Kayıtlar bu odaya yazılacak." : "📝 Kayıt odası kapatıldı.");
    }

    // Hedef üye: / menüsünde seçilen kişi, yazılı komutta ilk etiket.
    hedef(ctx) {
        if (ctx.isInteraction) {
            const u = ctx.get("kişi");
            return u ? { key: u.userKey, ad: this.mention(u) } : null;
        }
        const key = ctx.message && ctx.message.mentions[0];
        return key ? { key, ad: ctx.args[0] } : null;
    }

    // ---------------------------------------------------------------- panel
    panel(a, roomKey) {
        const filtreler = new ActionRowBuilder().addComponents(FILTRELER.map((f) =>
            new ButtonBuilder().setCustomId("bekci:f:" + f.ad).setLabel(f.etiket + (a[f.ad] ? " ✓" : ""))
                .setStyle(a[f.ad] ? ButtonStyle.Success : ButtonStyle.Secondary)));
        const genel = new ActionRowBuilder().addComponents(
            a.aktif
                ? new ButtonBuilder().setCustomId("bekci:aktif").setLabel("Bekçiyi durdur").setStyle(ButtonStyle.Danger)
                : new ButtonBuilder().setCustomId("bekci:aktif").setLabel("Bekçiyi aç").setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId("bekci:log").setLabel(a.logOda === roomKey ? "Kayıtları bu odaya yazma" : "Kayıtları bu odaya yaz")
                .setStyle(ButtonStyle.Secondary).setEmoji("📝"));
        const simdiki = a.uyariSiniri + "-" + a.cezaDakika;
        const menu = new StringSelectMenuBuilder().setCustomId("bekci:ceza").setPlaceholder("Ceza: " + this.cezaMetni(a))
            .addOptions(CEZALAR.map((c) => ({ label: c.ad, value: c.deger, default: c.deger === simdiki || (c.deger === "3-0" && !a.cezaDakika) })));
        return {
            content: "🛡️ Bekçi · " + this.ozet(a) + "\nFiltreye dokunarak aç/kapat. Kelime ve site listeleri: /bekci kelime, /bekci site",
            components: [filtreler, genel, new ActionRowBuilder().addComponents(menu)],
        };
    }

    // ---------------------------------------------------------------- kayıt ve ceza
    ayar(k) { return k ? this.getState(k, "kanallar") : null; }
    ayarVeyaYeni(k) { return this.ayar(k) || Object.assign({}, VARSAYILAN, { aktif: false }); }
    kaydet(k, a) { this.setState(k, a, true, "kanallar"); }
    cezaMetni(a) { return a.cezaDakika ? a.uyariSiniri + " uyarıda " + a.cezaDakika + " dk zaman aşımı" : "yok"; }
    ozet(a) {
        const d = (b) => (b ? "açık" : "kapalı");
        return "Durum: " + d(a.aktif) + " | küfür: " + d(a.kufur) + " | link: " + d(a.link) + " | flood: " + d(a.flood) +
            " | büyük harf: " + d(a.buyukharf) + "\nCeza: " + this.cezaMetni(a) + " | Kayıt odası: " + (a.logOda ? "var" : "yok");
    }
    uyariSayisi(ch, userKey) { return this.getState(ch + "|" + userKey, "uyarilar") || 0; }
    logla(ch, metin) { const a = this.ayar(ch); if (a && a.logOda) this.sendMessage(metin, a.logOda); }

    /** Zaman aşımı uygular (dakika 0: kaldırır). Hata metni ya da null döner. */
    async zamanAsimi(channelKey, roomKey, userKey, dakika, sebep) {
        if (this.apiVersion !== 1) { // eski sunucu
            if (dakika > 0) this.timeoutUser(roomKey, userKey, dakika * 60, sebep);
            else this.removeTimeout(roomKey, userKey);
            return null;
        }
        try {
            await this.timeoutMember(channelKey, userKey, dakika > 0 ? dakika * 60 : null, sebep || undefined);
            return null;
        } catch (e) {
            if (e.code === "hierarchy") return "botun rolü bu üyenin rolünden üstte olmalı.";
            if (e.code === "missing_permission") return "botun rolüne \"Üyelere Zaman Aşımı Uygula\" izni ver.";
            return e.message;
        }
    }

    /** Mesajı siler, uyarır; sınıra gelince zaman aşımı uygular. */
    async cezalandir(msg, sebep, metin) {
        const { channelKey, roomKey, user } = msg;
        const a = this.ayarVeyaYeni(channelKey);
        msg.delete();
        const sayi = this.uyariSayisi(channelKey, user.userKey) + 1;
        const kim = this.mention(user);
        if (a.cezaDakika > 0 && sayi >= a.uyariSiniri) {
            this.deleteState(channelKey + "|" + user.userKey, "uyarilar");
            const hata = await this.zamanAsimi(channelKey, roomKey, user.userKey, a.cezaDakika, "Bekçi: " + sebep);
            if (hata) console.warn("Zaman aşımı uygulanamadı: " + hata);
            this.sendMessage("🔇 " + kim + " " + (hata ? "uyarı sınırına ulaştı" : a.cezaDakika + " dk susturuldu") + " (" + sebep + ").", roomKey);
            this.logla(channelKey, "🔇 " + user.displayName + " — " + sebep + " — " + (hata ? "zaman aşımı uygulanamadı: " + hata : a.cezaDakika + " dk zaman aşımı"));
        } else {
            this.setState(channelKey + "|" + user.userKey, sayi, true, "uyarilar");
            const sinir = a.cezaDakika > 0 ? " (" + sayi + "/" + a.uyariSiniri + ")" : "";
            this.sendMessage("⚠️ " + kim + ", mesajın silindi: " + sebep + sinir, roomKey);
            this.logla(channelKey, "⚠️ " + user.displayName + " — " + sebep + ": " + String(metin || "").slice(0, 200));
        }
    }

    // Moderatörler ve "Mesajları Yönet" yetkisi olanlar filtreye takılmaz (10 dk önbellek).
    async muafMi(msg) {
        if (this.isOwner(msg.user)) return true;
        const k = msg.channelKey + "|" + msg.user.userKey;
        const c = this.izinOnbellek.get(k);
        if (c && Date.now() - c.t < 10 * 60 * 1000) return c.muaf;
        const muaf = await this.hasPerm(msg, MOD);
        if (this.izinOnbellek.size > 5000) this.izinOnbellek.clear();
        this.izinOnbellek.set(k, { muaf, t: Date.now() });
        return muaf;
    }

    floodMu(msg) {
        const k = msg.roomKey + "|" + msg.user.userKey;
        const simdi = Date.now();
        const liste = (this.akis.get(k) || []).filter((x) => simdi - x.t < 30000);
        liste.push({ t: simdi, metin: msg.text.trim().toLowerCase() });
        this.akis.set(k, liste);
        if (this.akis.size > 5000) this.akis.clear();
        const son5sn = liste.filter((x) => simdi - x.t < 5000).length;
        const ayni = liste.filter((x) => x.metin === liste[liste.length - 1].metin).length;
        return son5sn > 5 || ayni >= 3;
    }

    async onMessage(text, user, roomKey, channelKey, msg) {
        if (!msg.isChannel || msg.isSystem || !channelKey || !text) return;
        const a = this.ayar(channelKey);
        if (!a || !a.aktif) return;

        let sebep = null;
        if (a.kufur && kufurBul(text, a.kelimeler || [])) sebep = "uygunsuz dil";
        else if (a.link && yasakLinkBul(text, a.izinliSiteler || [])) sebep = "izinsiz link";
        else if (a.flood && this.floodMu(msg)) sebep = "flood";
        else if (a.buyukharf && buyukHarfMi(text)) sebep = "büyük harf";
        if (!sebep) return;
        if (await this.muafMi(msg)) return;
        await this.cezalandir(msg, sebep, text);
    }

    onServerError(info) {
        if (info.action === "msg_delete" || info.action === "message.delete") console.warn("Mesaj silinemedi: botun rolüne \"Mesajları Yönet\" izni ver.");
        else console.warn("Sunucu reddetti (" + info.action + "): " + info.message);
    }
}

globalThis.bot_instance = new Bekci();
