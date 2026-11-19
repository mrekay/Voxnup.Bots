/// <reference path="./voxbot.d.ts" />
/*
 * Bekçi — Voxnup açık kaynak moderasyon botu (MIT)
 * Küfür, link, flood ve BÜYÜK HARF filtresi; uyarı sayacı; sınıra gelen üyeye zaman aşımı.
 *
 * Kanalda:  /bekci:ac     → filtreleri bu kanalda açar
 *           /bekci:yardim → tüm komutlar
 *
 * Botun kanal rolünde gerekenler: "Mesajları Yönet" (silmek için), "Üyelere Zaman Aşımı Uygula"
 * (ceza için). Bot, cezalandıracağı kişiden üst rütbede olmalı. Bot Manager 2.1+.
 */

// ---------------------------------------------------------------- ortak yardımcılar
function etiket(bot, u) {
    if (typeof bot.mention === "function") return bot.mention(u);
    return u && u.username ? "@" + u.username : ((u && u.displayName) || "?");
}
async function izinleri(bot, roomKey, userKey) {
    if (typeof bot.getMemberPerms !== "function") return null;
    try { return await bot.getMemberPerms(roomKey, userKey); } catch (_) { return null; }
}
function izinVar(p, izin) {
    return !!p && (p.isOwner || p.isAdmin || p.perms.indexOf("administrator") >= 0 || p.perms.indexOf(izin) >= 0);
}
async function yetkiliMi(bot, ctx, izin) {
    if (bot.isOwner(ctx.user)) return true;
    return izinVar(await izinleri(bot, ctx.roomKey, ctx.user.userKey), izin);
}
function kanalGerekli(ctx) {
    if (ctx.channelKey) return true;
    ctx.reply("Bu komut yalnız bir kanal odasında çalışır.");
    return false;
}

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

const VARSAYILAN = {
    aktif: true,
    kufur: true, link: false, flood: true, buyukharf: false,
    kelimeler: [], izinliSiteler: ["voxnup.com", "youtube.com", "youtu.be"],
    uyariSiniri: 3, cezaDakika: 10, logOda: "",
};

class Bekci extends VoxBot {
    constructor() {
        super();
        this.name = "bekci";
        this.version = "1.0.0";
        this.description = "Küfür/link/flood filtresi, uyarı ve zaman aşımı.";
        this.prefix = null;
        this.akis = new Map();      // flood: roomKey|userKey -> [{t, metin}]
        this.izinOnbellek = new Map(); // channelKey|userKey -> {muaf, t}

        const mod = (izin, fn) => async (ctx) => {
            if (!kanalGerekli(ctx)) return;
            if (!await yetkiliMi(this, ctx, izin)) return ctx.reply("⛔ Bu komut için yetkin yok.");
            return fn(ctx);
        };

        this.command("ac", { description: "Bekçiyi bu kanalda açar" }, mod("manage_messages", (ctx) => {
            const a = this.ayar(ctx.channelKey) || Object.assign({}, VARSAYILAN);
            a.aktif = true;
            this.kaydet(ctx.channelKey, a);
            ctx.reply("🛡️ Bekçi bu kanalda açık.\n" + this.ozet(a));
        }));
        this.command("kapat", { description: "Bekçiyi bu kanalda durdurur" }, mod("manage_messages", (ctx) => {
            const a = this.ayar(ctx.channelKey);
            if (!a) return ctx.reply("Bekçi bu kanalda zaten kapalı.");
            a.aktif = false;
            this.kaydet(ctx.channelKey, a);
            ctx.reply("⏸️ Bekçi durduruldu.");
        }));
        this.command("durum", { description: "Ayarları gösterir" }, (ctx) => {
            if (!kanalGerekli(ctx)) return;
            const a = this.ayar(ctx.channelKey);
            ctx.reply(a ? this.ozet(a) : "Bekçi bu kanalda kurulu değil. Açmak için /" + this.name + ":ac");
        });
        this.command("filtre", { description: "Bir filtreyi açar/kapatır", usage: "<kufur|link|flood|buyukharf> <ac|kapat>", minArgs: 2 },
            mod("manage_messages", (ctx) => {
                const a = this.ayarVeyaYeni(ctx.channelKey);
                const ad = ctx.args[0].toLowerCase().replace("ü", "u").replace("ö", "o");
                if (["kufur", "link", "flood", "buyukharf"].indexOf(ad) < 0) return ctx.reply("Filtreler: kufur, link, flood, buyukharf");
                a[ad] = ctx.args[1].toLowerCase() !== "kapat";
                this.kaydet(ctx.channelKey, a);
                ctx.reply("✅ " + ad + ": " + (a[ad] ? "açık" : "kapalı"));
            }));
        this.command("kelime", { description: "Yasaklı kelime listesi", usage: "<ekle|sil|liste> [kelime]", minArgs: 1 },
            mod("manage_messages", (ctx) => {
                const a = this.ayarVeyaYeni(ctx.channelKey);
                const islem = ctx.args[0].toLowerCase();
                const kelime = ctx.args[1] ? normallestir(ctx.args[1]) : "";
                if (islem === "liste") return ctx.reply(a.kelimeler.length ? "Ek yasaklı kelimeler: " + a.kelimeler.join(", ") : "Ek yasaklı kelime yok (yerleşik liste her zaman açık).");
                if (!kelime) return ctx.reply("Kelime yaz: /" + this.name + ":kelime " + islem + " <kelime>");
                if (islem === "ekle") { if (a.kelimeler.indexOf(kelime) < 0) a.kelimeler.push(kelime); }
                else if (islem === "sil") a.kelimeler = a.kelimeler.filter((k) => k !== kelime);
                else return ctx.reply("ekle, sil ya da liste");
                this.kaydet(ctx.channelKey, a);
                ctx.reply("✅ Liste güncellendi (" + a.kelimeler.length + " kelime).");
            }));
        this.command("site", { description: "Link filtresinde izinli siteler", usage: "<ekle|sil|liste> [alan adı]", minArgs: 1 },
            mod("manage_messages", (ctx) => {
                const a = this.ayarVeyaYeni(ctx.channelKey);
                const islem = ctx.args[0].toLowerCase();
                const alan = (ctx.args[1] || "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
                if (islem === "liste") return ctx.reply("İzinli siteler: " + (a.izinliSiteler.join(", ") || "yok"));
                if (!alan) return ctx.reply("Alan adı yaz, ör. /" + this.name + ":site ekle github.com");
                if (islem === "ekle") { if (a.izinliSiteler.indexOf(alan) < 0) a.izinliSiteler.push(alan); }
                else if (islem === "sil") a.izinliSiteler = a.izinliSiteler.filter((d) => d !== alan);
                else return ctx.reply("ekle, sil ya da liste");
                this.kaydet(ctx.channelKey, a);
                ctx.reply("✅ İzinli siteler: " + a.izinliSiteler.join(", "));
            }));
        this.command("ceza", { description: "Kaç uyarıda kaç dakika zaman aşımı (0 = ceza yok)", usage: "<uyarı sayısı> <dakika>", minArgs: 2 },
            mod("timeout_members", (ctx) => {
                const a = this.ayarVeyaYeni(ctx.channelKey);
                a.uyariSiniri = Math.min(Math.max(parseInt(ctx.args[0]) || 3, 1), 20);
                a.cezaDakika = Math.min(Math.max(parseInt(ctx.args[1]) || 0, 0), 7 * 24 * 60);
                this.kaydet(ctx.channelKey, a);
                ctx.reply(a.cezaDakika ? "✅ " + a.uyariSiniri + " uyarıda " + a.cezaDakika + " dk zaman aşımı." : "✅ Ceza kapalı, yalnız uyarı verilecek.");
            }));
        this.command("log", { description: "Bekçi kayıtlarını bu odaya yazar (tekrar yazınca kapanır)" }, mod("manage_messages", (ctx) => {
            const a = this.ayarVeyaYeni(ctx.channelKey);
            a.logOda = a.logOda === ctx.roomKey ? "" : ctx.roomKey;
            this.kaydet(ctx.channelKey, a);
            ctx.reply(a.logOda ? "📝 Kayıtlar bu odaya yazılacak." : "📝 Kayıt odası kapatıldı.");
        }));
        this.command("uyarilar", { description: "Bir üyenin uyarı sayısı", usage: "@kullanıcı", minArgs: 1 }, mod("manage_messages", (ctx) => {
            const hedef = ctx.message.mentions[0];
            if (!hedef) return ctx.reply("Kişiyi @ ile etiketle.");
            ctx.reply(ctx.args[0] + ": " + this.uyariSayisi(ctx.channelKey, hedef) + " uyarı");
        }));
        this.command("affet", { description: "Uyarıları sıfırlar", usage: "@kullanıcı", minArgs: 1 }, mod("manage_messages", (ctx) => {
            const hedef = ctx.message.mentions[0];
            if (!hedef) return ctx.reply("Kişiyi @ ile etiketle.");
            this.deleteState(ctx.channelKey + "|" + hedef, "uyarilar");
            ctx.reply("🕊️ " + ctx.args[0] + " için uyarılar sıfırlandı.");
        }));
        this.command("sustur", { description: "Zaman aşımı uygular", usage: "@kullanıcı <dakika> [sebep]", minArgs: 2 }, mod("timeout_members", (ctx) => {
            const hedef = ctx.message.mentions[0];
            const dk = parseInt(ctx.args[1]);
            if (!hedef || !(dk > 0)) return ctx.reply("Kullanım: /" + this.name + ":sustur @kullanıcı <dakika> [sebep]");
            if (!this.zamanAsimi(ctx.roomKey, hedef, dk, ctx.args.slice(2).join(" ") || "Moderatör kararı")) {
                return ctx.reply("Bu Bot Manager sürümü zaman aşımını desteklemiyor.");
            }
            ctx.reply("🔇 " + ctx.args[0] + " " + dk + " dk susturuldu.");
            this.logla(ctx.channelKey, "🔇 " + ctx.user.displayName + " → " + ctx.args[0] + " " + dk + " dk susturdu.");
        }));
        this.command("coz", { description: "Zaman aşımını kaldırır", usage: "@kullanıcı", minArgs: 1, aliases: ["çöz"] }, mod("timeout_members", (ctx) => {
            const hedef = ctx.message.mentions[0];
            if (!hedef || typeof this.removeTimeout !== "function") return ctx.reply("Kişiyi @ ile etiketle.");
            this.removeTimeout(ctx.roomKey, hedef);
            ctx.reply("🔊 " + ctx.args[0] + " artık yazabilir.");
        }));
    }

    // --- ayarlar
    ayar(k) { return k ? this.getState(k, "kanallar") : null; }
    ayarVeyaYeni(k) { return this.ayar(k) || Object.assign({}, VARSAYILAN, { aktif: false }); }
    kaydet(k, a) { this.setState(k, a, true, "kanallar"); }
    ozet(a) {
        const d = (b) => (b ? "açık" : "kapalı");
        return "Durum: " + d(a.aktif) + " | küfür: " + d(a.kufur) + " | link: " + d(a.link) + " | flood: " + d(a.flood) +
            " | büyük harf: " + d(a.buyukharf) + "\nCeza: " + (a.cezaDakika ? a.uyariSiniri + " uyarıda " + a.cezaDakika + " dk zaman aşımı" : "yok");
    }
    uyariSayisi(ch, userKey) { return this.getState(ch + "|" + userKey, "uyarilar") || 0; }
    logla(ch, metin) { const a = this.ayar(ch); if (a && a.logOda) this.sendMessage(metin, a.logOda); }
    zamanAsimi(roomKey, userKey, dakika, sebep) {
        if (typeof this.timeoutUser !== "function") return false;
        this.timeoutUser(roomKey, userKey, dakika * 60, sebep);
        return true;
    }

    // Moderatörler ve "Mesajları Yönet" yetkisi olanlar filtreye takılmaz (10 dk önbellek).
    async muafMi(msg) {
        if (this.isOwner(msg.user)) return true;
        const k = msg.channelKey + "|" + msg.user.userKey;
        const c = this.izinOnbellek.get(k);
        if (c && Date.now() - c.t < 10 * 60 * 1000) return c.muaf;
        const p = await izinleri(this, msg.roomKey, msg.user.userKey);
        const muaf = izinVar(p, "manage_messages");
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

        msg.delete();
        const sayi = this.uyariSayisi(channelKey, user.userKey) + 1;
        const kim = etiket(this, user);
        if (a.cezaDakika > 0 && sayi >= a.uyariSiniri) {
            this.deleteState(channelKey + "|" + user.userKey, "uyarilar");
            const oldu = this.zamanAsimi(roomKey, user.userKey, a.cezaDakika, "Bekçi: " + sebep);
            this.sendMessage("🔇 " + kim + " " + (oldu ? a.cezaDakika + " dk susturuldu" : "uyarı sınırına ulaştı") + " (" + sebep + ").", roomKey);
            this.logla(channelKey, "🔇 " + user.displayName + " — " + sebep + " — " + (oldu ? a.cezaDakika + " dk zaman aşımı" : "sınır aşıldı"));
        } else {
            this.setState(channelKey + "|" + user.userKey, sayi, true, "uyarilar");
            const sinir = a.cezaDakika > 0 ? " (" + sayi + "/" + a.uyariSiniri + ")" : "";
            this.sendMessage("⚠️ " + kim + ", mesajın silindi: " + sebep + sinir, roomKey);
            this.logla(channelKey, "⚠️ " + user.displayName + " — " + sebep + ": " + text.slice(0, 200));
        }
    }

    onServerError(info) {
        if (info.action === "msg_delete") console.warn("Mesaj silinemedi: botun rolüne \"Mesajları Yönet\" izni ver.");
        else console.warn("Sunucu reddetti (" + info.action + "): " + info.message);
    }
}

globalThis.bot_instance = new Bekci();
