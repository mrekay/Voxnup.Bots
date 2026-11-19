/// <reference path="./voxbot.d.ts" />
/*
 * Hatırlatıcı — Voxnup açık kaynak bot (MIT)
 * Kişisel hatırlatmalar ve kanal etkinlikleri (15 dk önce ve tam vaktinde duyurur).
 *
 *   !hatirlat 20dk çayı demle          !hatirlat 1sa30dk toplantı
 *   !hatirlat 21:30 maç başlıyor       !hatirlat yarın 10:00 fatura
 *   !hatirlatmalarim   !sil <no>
 *   !etkinlik cuma 21:00 CS2 turnuvası   (yetkililer)   !etkinlikler   !etkinliksil <no>
 *
 * Saatler Türkiye saatidir (UTC+3). Bot Manager 2.1+; etkinlikte @everyone için botun
 * rolünde "@everyone Etiketle" izni olmalı.
 */

function etiket(bot, u) {
    if (typeof bot.mention === "function") return bot.mention(u);
    return u && u.username ? "@" + u.username : ((u && u.displayName) || "");
}
async function yetkiliMi(bot, ctx, izin) {
    if (bot.isOwner(ctx.user)) return true;
    if (!ctx.channelKey) return true;
    if (typeof bot.getMemberPerms !== "function") return false;
    try {
        const p = await bot.getMemberPerms(ctx.roomKey, ctx.user.userKey);
        return !!p && (p.isOwner || p.isAdmin || p.perms.indexOf("administrator") >= 0 || p.perms.indexOf(izin) >= 0);
    } catch (_) { return false; }
}

const SAAT_DILIMI = 3;            // UTC+3
const KISI_BASI_SINIR = 10;
const ODA_BASI_ETKINLIK = 20;
const EN_UZUN_GUN = 60;
const ON_HABER_DK = 15;
const GUNLER = { pazar: 0, pazartesi: 1, sali: 2, salı: 2, carsamba: 3, çarşamba: 3, persembe: 4, perşembe: 4, cuma: 5, cumartesi: 6 };

const iki = (n) => ("0" + n).slice(-2);
// "TR saati" alanlarıyla çalışmak için: epoch ms ↔ UTC+3 kaydırılmış Date
const trDate = (ms) => new Date(ms + SAAT_DILIMI * 3600000);
const trYaz = (ms) => {
    const d = trDate(ms);
    const bugun = trDate(Date.now());
    const ayniGun = d.getUTCFullYear() === bugun.getUTCFullYear() && d.getUTCMonth() === bugun.getUTCMonth() && d.getUTCDate() === bugun.getUTCDate();
    const saat = iki(d.getUTCHours()) + ":" + iki(d.getUTCMinutes());
    return ayniGun ? "bugün " + saat : iki(d.getUTCDate()) + "." + iki(d.getUTCMonth() + 1) + " " + saat;
};
// TR saatiyle (gün kaydırma, saat, dakika) → epoch ms
function trZaman(gunEkle, saat, dk) {
    const b = trDate(Date.now());
    return Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate() + gunEkle, saat, dk) - SAAT_DILIMI * 3600000;
}

/**
 * Zaman ifadesini çözer. Dönüş: { zaman: epochMs, kalan: "metin" } ya da null.
 * Desteklenen: 20dk / 2sa / 1g / 1sa30dk / 45sn · 21:30 · yarın 10:00 · cuma 21:00 · 24.12 20:00
 */
function zamanCoz(args) {
    if (!args.length) return null;
    const a0 = args[0].toLowerCase();

    const sure = /^(?:(\d+)g)?(?:(\d+)(?:sa|s))?(?:(\d+)(?:dk|d|m))?(?:(\d+)sn)?$/.exec(a0);
    if (sure && a0 && (sure[1] || sure[2] || sure[3] || sure[4])) {
        const ms = ((+sure[1] || 0) * 1440 + (+sure[2] || 0) * 60 + (+sure[3] || 0)) * 60000 + (+sure[4] || 0) * 1000;
        return ms > 0 ? { zaman: Date.now() + ms, kalan: args.slice(1).join(" ") } : null;
    }

    let gunEkle = null, i = 0;
    if (a0 === "bugün" || a0 === "bugun") { gunEkle = 0; i = 1; }
    else if (a0 === "yarın" || a0 === "yarin") { gunEkle = 1; i = 1; }
    else if (GUNLER[a0] !== undefined) {
        const bugun = trDate(Date.now()).getUTCDay();
        gunEkle = (GUNLER[a0] - bugun + 7) % 7; i = 1;
    } else {
        const tarih = /^(\d{1,2})[./](\d{1,2})$/.exec(a0);
        if (tarih) {
            const b = trDate(Date.now());
            let hedef = Date.UTC(b.getUTCFullYear(), +tarih[2] - 1, +tarih[1]);
            const bugun = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate());
            if (hedef < bugun) hedef = Date.UTC(b.getUTCFullYear() + 1, +tarih[2] - 1, +tarih[1]);
            gunEkle = Math.round((hedef - bugun) / 86400000); i = 1;
        }
    }
    const s = /^(\d{1,2})[:.](\d{2})$/.exec(args[i] || "");
    if (!s || +s[1] > 23 || +s[2] > 59) return null;
    let zaman = trZaman(gunEkle === null ? 0 : gunEkle, +s[1], +s[2]);
    if (zaman <= Date.now()) {
        if (gunEkle === null || gunEkle === 0) zaman += (gunEkle === null ? 1 : 7) * 86400000; // geçmiş saat → yarın; "bugün"/aynı gün adı → haftaya
        else return null;
    }
    return { zaman, kalan: args.slice(i + 1).join(" ") };
}

class Hatirlatici extends VoxBot {
    constructor() {
        super();
        this.name = "hatirlatici";
        this.version = "1.0.0";
        this.description = "Hatırlatmalar ve kanal etkinlikleri.";
        this.prefix = "!";

        this.command("hatirlat", { description: "Hatırlatma kurar", usage: "<20dk | 21:30 | yarın 10:00> <ne?>", minArgs: 2, aliases: ["hatırlat", "hatirla"], cooldown: 2 }, (ctx) => {
            const z = zamanCoz(ctx.args);
            if (!z || !z.kalan) return ctx.reply("Anlayamadım. Örnek: !hatirlat 20dk çayı demle · !hatirlat yarın 10:00 fatura");
            if (z.zaman - Date.now() > EN_UZUN_GUN * 86400000) return ctx.reply("En fazla " + EN_UZUN_GUN + " gün sonrasına kurabilirsin.");
            const liste = this.liste("kisisel").filter((h) => h.kisi === ctx.user.userKey);
            if (liste.length >= KISI_BASI_SINIR) return ctx.reply("En fazla " + KISI_BASI_SINIR + " hatırlatman olabilir. !hatirlatmalarim ile bak.");
            const no = this.yeniNo();
            this.ekle("kisisel", { no, zaman: z.zaman, metin: z.kalan.slice(0, 500), kisi: ctx.user.userKey, ad: ctx.user.displayName, username: ctx.user.username || "", oda: ctx.roomKey });
            ctx.reply("⏰ Tamam, " + trYaz(z.zaman) + " hatırlatacağım. (no: " + no + ")");
        });

        this.command("hatirlatmalarim", { description: "Kurduğun hatırlatmalar", aliases: ["hatırlatmalarım"] }, (ctx) => {
            const l = this.liste("kisisel").filter((h) => h.kisi === ctx.user.userKey).sort((a, b) => a.zaman - b.zaman);
            ctx.reply(l.length ? "⏰ Hatırlatmaların:\n" + l.map((h) => "#" + h.no + " · " + trYaz(h.zaman) + " · " + h.metin).join("\n") : "Kurulu hatırlatman yok.");
        });

        this.command("sil", { description: "Hatırlatmanı siler", usage: "<no>", minArgs: 1 }, (ctx) => {
            const no = parseInt(ctx.args[0].replace("#", ""));
            const l = this.liste("kisisel");
            const h = l.find((x) => x.no === no && x.kisi === ctx.user.userKey);
            if (!h) return ctx.reply("Böyle bir hatırlatman yok.");
            this.kaydet("kisisel", l.filter((x) => x !== h));
            ctx.reply("🗑️ #" + no + " silindi.");
        });

        this.command("etkinlik", { description: "Kanal etkinliği duyurur (yetkili)", usage: "<cuma 21:00 | 24.12 20:00> <başlık>", minArgs: 2 }, async (ctx) => {
            if (!await yetkiliMi(this, ctx, "mention_everyone")) return ctx.reply("⛔ Etkinlik için \"@everyone Etiketle\" yetkisi gerekiyor.");
            const z = zamanCoz(ctx.args);
            if (!z || !z.kalan) return ctx.reply("Örnek: !etkinlik cuma 21:00 CS2 turnuvası");
            if (this.liste("etkinlik").filter((e) => e.oda === ctx.roomKey).length >= ODA_BASI_ETKINLIK) return ctx.reply("Bu odada çok fazla etkinlik var.");
            const no = this.yeniNo();
            this.ekle("etkinlik", { no, zaman: z.zaman, metin: z.kalan.slice(0, 300), oda: ctx.roomKey, kuran: ctx.user.displayName, onHaber: z.zaman - Date.now() <= ON_HABER_DK * 60000 });
            ctx.reply("📅 Etkinlik #" + no + ": " + z.kalan + " — " + trYaz(z.zaman) + ". " +
                (z.zaman - Date.now() > ON_HABER_DK * 60000 ? ON_HABER_DK + " dk önce ve tam vaktinde" : "Tam vaktinde") + " duyurulacak.");
        });

        this.command("etkinlikler", { description: "Bu odadaki yaklaşan etkinlikler" }, (ctx) => {
            const l = this.liste("etkinlik").filter((e) => e.oda === ctx.roomKey).sort((a, b) => a.zaman - b.zaman);
            ctx.reply(l.length ? "📅 Yaklaşan etkinlikler:\n" + l.map((e) => "#" + e.no + " · " + trYaz(e.zaman) + " · " + e.metin).join("\n") : "Yaklaşan etkinlik yok.");
        });

        this.command("etkinliksil", { description: "Etkinliği iptal eder (yetkili)", usage: "<no>", minArgs: 1 }, async (ctx) => {
            if (!await yetkiliMi(this, ctx, "mention_everyone")) return ctx.reply("⛔ Yetkin yok.");
            const no = parseInt(ctx.args[0].replace("#", ""));
            const l = this.liste("etkinlik");
            const e = l.find((x) => x.no === no && x.oda === ctx.roomKey);
            if (!e) return ctx.reply("Bu odada #" + no + " diye bir etkinlik yok.");
            this.kaydet("etkinlik", l.filter((x) => x !== e));
            ctx.reply("❌ \"" + e.metin + "\" iptal edildi.");
        });
    }

    liste(tur) { return this.getState(tur, "kayitlar") || []; }
    kaydet(tur, l) { this.setState(tur, l, true, "kayitlar"); }
    ekle(tur, kayit) { const l = this.liste(tur); l.push(kayit); this.kaydet(tur, l); }
    yeniNo() { const n = (this.getState("sayac", "kayitlar") || 0) + 1; this.setState("sayac", n, true, "kayitlar"); return n; }

    tik() {
        const simdi = Date.now();
        const kisisel = this.liste("kisisel");
        const kalan = [];
        for (const h of kisisel) {
            if (h.zaman > simdi) { kalan.push(h); continue; }
            const kim = h.username ? "@" + h.username : h.ad;
            this.sendMessage("⏰ " + kim + ", hatırlatma: " + h.metin, h.oda);
        }
        if (kalan.length !== kisisel.length) this.kaydet("kisisel", kalan);

        const etk = this.liste("etkinlik");
        let degisti = false;
        const etkKalan = [];
        for (const e of etk) {
            if (!e.onHaber && e.zaman - simdi <= ON_HABER_DK * 60000 && e.zaman > simdi) {
                this.sendMessage("📣 @everyone " + Math.max(1, Math.round((e.zaman - simdi) / 60000)) + " dakika sonra: " + e.metin, e.oda);
                e.onHaber = true; degisti = true;
            }
            if (e.zaman <= simdi) {
                this.sendMessage("🎉 @everyone Başlıyor: " + e.metin, e.oda);
                degisti = true;
                continue;
            }
            etkKalan.push(e);
        }
        if (degisti) this.kaydet("etkinlik", etkKalan);
    }

    onReady(info) {
        if (info.reconnected) return;
        this.tik(); // kapalıyken vakti geçenler hemen gönderilir
        this.every(15 * 1000, () => this.tik());
    }

    onCommand() { } // başka botların "!" komutlarına karışma
}

globalThis.bot_instance = new Hatirlatici();
