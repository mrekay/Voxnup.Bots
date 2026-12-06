/// <reference path="../../voxbot.d.ts" />
/*
 * VoxBot · Hatırlatıcı modülü (Hatırlatıcı botundan, MIT)
 * Kişisel hatırlatmalar ve kanal etkinlikleri (15 dk önce ve tam vaktinde duyurur).
 *
 * / menüsünden:  /hatirlat zaman:20dk ne:çayı demle    /hatirlatmalarim    /hatirlatmasil
 *                /etkinlik (form açılır; yetkililer)   /etkinlikler        /etkinliksil
 * Etkinlik mesajındaki "Katılıyorum" düğmesiyle katılanlar sayılır, başlarken etiketlenir.
 * Yazarak:  !hatirlat 20dk çayı demle · !hatirlat yarın 10:00 fatura · !hatirlatmalarim · !sil <no>
 *           !etkinlik cuma 21:00 CS2 turnuvası (yetkililer) · !etkinlikler · !etkinliksil <no>
 * Saatler Türkiye saatidir (UTC+3). Etkinlikte @everyone için botun rolünde "@everyone Etiketle" izni olmalı.
 */

const { Modul } = require("../lib/modul");

// DM ve grup odalarında herkes kendi odasını yönetir; kanal odasında yetki gerekir.
async function yetkiliMi(bot, ctx, izin) {
    if (bot.isOwner(ctx.user)) return true;
    if (!ctx.channelKey) return true;
    return bot.hasPerm(ctx, izin);
}

const kisalt = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const YETKI = "mention_everyone";
const EN_COK_KATILAN = 200;
const ZAMAN_ORNEKLERI = ["10dk", "20dk", "30dk", "1sa", "1sa30dk", "2sa", "1g", "bugün 21:00", "yarın 10:00", "cuma 21:00", "cumartesi 20:00"];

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

class Hatirlatici extends Modul {
    constructor(bot) {
        super(bot, "hatirlatici");

        const zamanSecenegi = (zorunlu) => ({
            name: "zaman", type: "string", description: "20dk, 1sa30dk, 21:30, yarın 10:00, cuma 21:00, 24.12 20:00", required: zorunlu, max_length: 30,
            autocomplete: (ctx) => {
                const q = String(ctx.focused ? ctx.focused.value : "").toLocaleLowerCase("tr");
                const l = ZAMAN_ORNEKLERI.filter((z) => z.indexOf(q) === 0);
                return (q && l.indexOf(q) < 0 ? [q] : []).concat(l).slice(0, 25);
            },
        });
        // Slash'ta zaman ve metin ayrı gelir; yazılı komuttaki gibi tek argüman listesine çevrilir.
        const argumanlar = (ctx, zamanAd, metinAd) => ctx.isInteraction
            ? (String(ctx.options[zamanAd] || "") + " " + String(ctx.options[metinAd] || "")).trim().split(/\s+/)
            : ctx.args;

        this.command("hatirlat", {
            description: "Hatırlatma kurar", usage: "<20dk | 21:30 | yarın 10:00> <ne?>", minArgs: 2, aliases: ["hatırlat", "hatirla"], cooldown: 2,
            ephemeral: true,
            options: [zamanSecenegi(true), { name: "ne", type: "string", description: "Ne hatırlatayım?", required: true, max_length: 500 }],
        }, (ctx) => {
            const z = zamanCoz(argumanlar(ctx, "zaman", "ne"));
            if (!z || !z.kalan) return ctx.reply("Anlayamadım. Örnek: !hatirlat 20dk çayı demle · !hatirlat yarın 10:00 fatura");
            if (z.zaman - Date.now() > EN_UZUN_GUN * 86400000) return ctx.reply("En fazla " + EN_UZUN_GUN + " gün sonrasına kurabilirsin.");
            const liste = this.liste("kisisel").filter((h) => h.kisi === ctx.user.userKey);
            if (liste.length >= KISI_BASI_SINIR) return ctx.reply("En fazla " + KISI_BASI_SINIR + " hatırlatman olabilir. /hatirlatmalarim ile bak.");
            const no = this.yeniNo();
            this.ekle("kisisel", { no, zaman: z.zaman, metin: z.kalan.slice(0, 500), kisi: ctx.user.userKey, ad: ctx.user.displayName, username: ctx.user.username || "", oda: ctx.roomKey, kanal: ctx.channelKey || "" });
            ctx.reply("⏰ Tamam, " + trYaz(z.zaman) + " hatırlatacağım. (no: " + no + ")");
        });

        this.command("hatirlatmalarim", { description: "Kurduğun hatırlatmalar", aliases: ["hatırlatmalarım"], ephemeral: true, slash: true }, (ctx) => {
            ctx.reply(this.hatirlatmaPaneli(ctx.user.userKey));
        });

        // Tek dosyalı bottaki /sil, VoxBot'ta /hatirlatmasil (başka modüllerin silme işleriyle karışmasın); !sil de çalışır.
        this.command("hatirlatmasil", {
            description: "Hatırlatmanı siler", usage: "<no>", minArgs: 1, aliases: ["sil"], ephemeral: true,
            options: [{ name: "no", type: "integer", description: "Hatırlatma", required: true, min: 1,
                autocomplete: (ctx) => this.kisisel(ctx.user.userKey).map((h) => ({ name: kisalt("#" + h.no + " · " + trYaz(h.zaman) + " · " + h.metin, 100), value: h.no })) }],
        }, (ctx) => {
            const no = ctx.isInteraction ? ctx.options.no : parseInt(String(ctx.args[0]).replace("#", ""));
            if (!this.hatirlatmaSil(ctx.user.userKey, no)) return ctx.reply("Böyle bir hatırlatman yok.");
            ctx.reply("🗑️ #" + no + " silindi.");
        });

        this.command("etkinlik", {
            description: "Kanal etkinliği duyurur (yetkili)", usage: "<cuma 21:00 | 24.12 20:00> <başlık>", minArgs: 2,
            requiredPerm: YETKI,
            options: [zamanSecenegi(false), { name: "baslik", type: "string", description: "Etkinliğin adı", max_length: 300 }],
        }, async (ctx) => {
            if (!ctx.isInteraction && !await yetkiliMi(this, ctx, YETKI)) return ctx.reply("⛔ Etkinlik için \"@everyone Etiketle\" yetkisi gerekiyor.");
            // / menüsünde zaman ya da başlık eksikse form açılır.
            if (ctx.isInteraction && !(ctx.options.zaman && ctx.options.baslik)) return ctx.showModal(this.etkinlikFormu(ctx.options.zaman, ctx.options.baslik));
            return this.etkinlikKur(ctx, argumanlar(ctx, "zaman", "baslik"));
        });

        this.modal("etk:form", async (ctx) => {
            if (!await yetkiliMi(this, ctx, YETKI)) return ctx.reply("⛔ Etkinlik için \"@everyone Etiketle\" yetkisi gerekiyor.", { ephemeral: true });
            const args = (String(ctx.field("zaman") || "") + " " + String(ctx.field("baslik") || "")).trim().split(/\s+/);
            return this.etkinlikKur(ctx, args, String(ctx.field("aciklama") || "").trim().slice(0, 500));
        });

        this.command("etkinlikler", { description: "Bu odadaki yaklaşan etkinlikler", slash: true }, (ctx) => {
            const l = this.liste("etkinlik").filter((e) => e.oda === ctx.roomKey).sort((a, b) => a.zaman - b.zaman);
            ctx.reply(l.length ? "📅 Yaklaşan etkinlikler:\n" + l.map((e) => "#" + e.no + " · " + trYaz(e.zaman) + " · " + e.metin +
                ((e.katilanlar || []).length ? " (✋ " + e.katilanlar.length + ")" : "")).join("\n") : "Yaklaşan etkinlik yok.");
        });

        this.command("etkinliksil", {
            description: "Etkinliği iptal eder (yetkili)", usage: "<no>", minArgs: 1, requiredPerm: YETKI,
            options: [{ name: "no", type: "integer", description: "Etkinlik", required: true, min: 1,
                autocomplete: (ctx) => this.liste("etkinlik").filter((e) => e.oda === ctx.roomKey)
                    .map((e) => ({ name: kisalt("#" + e.no + " · " + trYaz(e.zaman) + " · " + e.metin, 100), value: e.no })) }],
        }, async (ctx) => {
            if (!ctx.isInteraction && !await yetkiliMi(this, ctx, YETKI)) return ctx.reply("⛔ Yetkin yok.");
            const no = ctx.isInteraction ? ctx.options.no : parseInt(String(ctx.args[0]).replace("#", ""));
            const l = this.liste("etkinlik");
            const e = l.find((x) => x.no === no && x.oda === ctx.roomKey);
            if (!e) return ctx.reply("Bu odada #" + no + " diye bir etkinlik yok.", { ephemeral: true });
            this.kaydet("etkinlik", l.filter((x) => x !== e));
            this.mesajiKapat(e, "❌ İptal edildi.");
            ctx.reply("❌ \"" + e.metin + "\" iptal edildi.");
        });

        // --- düğmeler: etkinliğe katılım, hatırlatma silme menüsü
        this.component("etk", async (ctx) => {
            const [, islem, noYazi] = ctx.customId.split(":");
            const l = this.liste("etkinlik");
            const e = l.find((x) => x.no === parseInt(noYazi) && x.oda === ctx.roomKey);
            if (!e) return ctx.reply("Bu etkinlik bitti ya da iptal edildi.", { ephemeral: true });
            e.katilanlar = e.katilanlar || [];
            if (islem === "kim") {
                return ctx.reply(e.katilanlar.length ? "✋ Katılanlar: " + e.katilanlar.map((k) => k.a).join(", ") : "Henüz katılan yok.", { ephemeral: true });
            }
            const i = e.katilanlar.findIndex((k) => k.k === ctx.user.userKey);
            if (i >= 0) e.katilanlar.splice(i, 1);
            else if (e.katilanlar.length >= EN_COK_KATILAN) return ctx.reply("Katılımcı listesi dolu.", { ephemeral: true });
            else e.katilanlar.push({ k: ctx.user.userKey, u: ctx.user.username || "", a: ctx.user.displayName });
            this.kaydet("etkinlik", l);
            await ctx.update(this.etkinlikMesaji(e));
            ctx.followUp(i >= 0 ? "Katılımını geri aldım." : "✋ Katılımın kaydedildi; başlarken seni etiketleyeceğim.", { ephemeral: true });
        });

        this.component("hat:sil", (ctx) => {
            for (const v of ctx.values) this.hatirlatmaSil(ctx.user.userKey, parseInt(v));
            return ctx.update(this.hatirlatmaPaneli(ctx.user.userKey));
        });
    }

    // ---------------------------------------------------------------- kişisel hatırlatmalar
    kisisel(userKey) { return this.liste("kisisel").filter((h) => h.kisi === userKey).sort((a, b) => a.zaman - b.zaman); }
    hatirlatmaSil(userKey, no) {
        const l = this.liste("kisisel");
        const h = l.find((x) => x.no === no && x.kisi === userKey);
        if (!h) return false;
        this.kaydet("kisisel", l.filter((x) => x !== h));
        return true;
    }
    hatirlatmaPaneli(userKey) {
        const l = this.kisisel(userKey);
        if (!l.length) return { content: "Kurulu hatırlatman yok. Kurmak için: /hatirlat", components: [] };
        const menu = new StringSelectMenuBuilder().setCustomId("hat:sil").setPlaceholder("Silmek istediklerini seç")
            .setMinValues(1).setMaxValues(l.length)
            .addOptions(l.map((h) => ({ label: kisalt("#" + h.no + " · " + h.metin, 100), value: String(h.no), description: trYaz(h.zaman) })));
        return {
            content: "⏰ Hatırlatmaların:\n" + l.map((h) => "#" + h.no + " · " + trYaz(h.zaman) + " · " + h.metin).join("\n"),
            components: [new ActionRowBuilder().addComponents(menu)],
        };
    }

    // ---------------------------------------------------------------- etkinlikler
    etkinlikFormu(zaman, baslik) {
        const z = new TextInputBuilder().setCustomId("zaman").setLabel("Ne zaman? (cuma 21:00, 24.12 20:00, 2sa)").setStyle(TextInputStyle.Short)
            .setRequired(true).setMaxLength(30).setPlaceholder("cuma 21:00");
        const b = new TextInputBuilder().setCustomId("baslik").setLabel("Başlık").setStyle(TextInputStyle.Short)
            .setRequired(true).setMaxLength(300).setPlaceholder("CS2 turnuvası");
        if (zaman) z.setValue(String(zaman));
        if (baslik) b.setValue(String(baslik));
        return new ModalBuilder().setCustomId("etk:form").setTitle("Etkinlik").addComponents(z, b,
            new TextInputBuilder().setCustomId("aciklama").setLabel("Açıklama (isteğe bağlı)").setStyle(TextInputStyle.Paragraph)
                .setRequired(false).setMaxLength(500));
    }

    async etkinlikKur(ctx, args, aciklama) {
        const z = zamanCoz(args);
        if (!z || !z.kalan) return ctx.reply("Zamanı anlayamadım. Örnek: cuma 21:00 · 24.12 20:00 · 2sa", { ephemeral: true });
        if (z.zaman - Date.now() > EN_UZUN_GUN * 86400000) return ctx.reply("En fazla " + EN_UZUN_GUN + " gün sonrasına kurabilirsin.", { ephemeral: true });
        if (this.liste("etkinlik").filter((e) => e.oda === ctx.roomKey).length >= ODA_BASI_ETKINLIK) return ctx.reply("Bu odada çok fazla etkinlik var.", { ephemeral: true });
        const no = this.yeniNo();
        const e = {
            no, zaman: z.zaman, metin: z.kalan.slice(0, 300), aciklama: aciklama || "", oda: ctx.roomKey, kanal: ctx.channelKey || "", kuran: ctx.user.displayName,
            onHaber: z.zaman - Date.now() <= ON_HABER_DK * 60000, katilanlar: [], mesaj: "",
        };
        this.ekle("etkinlik", e);
        const r = await ctx.reply(this.etkinlikMesaji(e));
        // Başlayınca ya da iptalde düğmeleri kaldırmak için mesajın anahtarı saklanır.
        if (r && r.messageKey) this.guncelle(no, (x) => { x.mesaj = r.messageKey; });
    }

    /** Etkinlik mesajı ve katılım düğmeleri; not verilirse (başladı / iptal) düğmesiz son hâli. */
    etkinlikMesaji(e, not) {
        const n = (e.katilanlar || []).length;
        const ust = "📅 Etkinlik #" + e.no + ": " + e.metin + "\n🕒 " + trYaz(e.zaman) + " · düzenleyen " + e.kuran +
            (e.aciklama ? "\n" + e.aciklama : "");
        if (not) return { content: ust + "\n✋ " + n + " kişi katıldı. " + not, components: [] };
        const content = ust + "\n" + (e.onHaber ? "Tam vaktinde" : ON_HABER_DK + " dk önce ve tam vaktinde") + " duyurulacak. ✋ " + n + " kişi katılıyor.";
        return {
            content,
            components: [new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("etk:katil:" + e.no).setLabel("Katılıyorum").setStyle(ButtonStyle.Success).setEmoji("✋"),
                new ButtonBuilder().setCustomId("etk:kim:" + e.no).setLabel("Kimler katılıyor?").setStyle(ButtonStyle.Secondary))],
        };
    }

    mesajiKapat(e, not) {
        if (!e.mesaj) return;
        this.editMessage(e.mesaj, this.etkinlikMesaji(e, not), e.oda)
            .catch((err) => console.warn("Etkinlik mesajı düzenlenemedi: " + err.message));
    }

    // ---------------------------------------------------------------- kayıt
    liste(tur) { return this.getState(tur, "kayitlar") || []; }
    kaydet(tur, l) { this.setState(tur, l, true, "kayitlar"); }
    ekle(tur, kayit) { const l = this.liste(tur); l.push(kayit); this.kaydet(tur, l); }
    guncelle(no, fn) { const l = this.liste("etkinlik"); const e = l.find((x) => x.no === no); if (e) { fn(e); this.kaydet("etkinlik", l); } }
    yeniNo() { const n = (this.getState("sayac", "kayitlar") || 0) + 1; this.setState("sayac", n, true, "kayitlar"); return n; }

    tik() {
        const simdi = Date.now();
        const kisisel = this.liste("kisisel");
        const kalan = [];
        for (const h of kisisel) {
            if (h.zaman > simdi) { kalan.push(h); continue; }
            if (h.kanal && !this.acik(h.kanal)) continue; // modül o kanalda kapatıldı: vakti gelen sessizce düşer
            const kim = h.username ? "@" + h.username : h.ad;
            this.sendMessage("⏰ " + kim + ", hatırlatma: " + h.metin, h.oda);
        }
        if (kalan.length !== kisisel.length) this.kaydet("kisisel", kalan);

        const etk = this.liste("etkinlik");
        let degisti = false;
        const etkKalan = [];
        for (const e of etk) {
            if (e.kanal && !this.acik(e.kanal)) {
                if (e.zaman <= simdi) degisti = true; // kapalı kanalda vakti geçen etkinlik duyurulmadan kalkar
                else etkKalan.push(e);
                continue;
            }
            if (!e.onHaber && e.zaman - simdi <= ON_HABER_DK * 60000 && e.zaman > simdi) {
                this.sendMessage("📣 @everyone " + Math.max(1, Math.round((e.zaman - simdi) / 60000)) + " dakika sonra: " + e.metin, e.oda);
                e.onHaber = true; degisti = true;
            }
            if (e.zaman <= simdi) {
                const katilan = (e.katilanlar || []).slice(0, 50).map((k) => (k.u ? "@" + k.u : k.a));
                this.sendMessage("🎉 @everyone Başlıyor: " + e.metin + (katilan.length ? "\n✋ " + katilan.join(" ") : ""), e.oda);
                this.mesajiKapat(e, "🎉 Başladı.");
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

    /** VoxBot panelinden açılınca gösterilecek not. */
    modulAcildi() { return "Komutlar: /hatirlat, /etkinlik, /etkinlikler."; }
}

module.exports = Hatirlatici;
