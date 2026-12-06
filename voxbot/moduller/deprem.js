/// <reference path="../../voxbot.d.ts" />
/*
 * VoxBot · Deprem modülü (Deprem botundan, MIT)
 * Kandilli ve AFAD verilerini izler; eşiği geçen depremi abone odalara yazar.
 * Veri: api.orhanaydogdu.com.tr (Kandilli + AFAD'ın açık JSON aynası).
 *
 * / menüsünden:  /deprem abone esik:4 il:İzmir   → bu odaya 4.0 ve üstü depremler (ayar paneli açılır)
 *                /deprem son · /deprem buyuk · /deprem il · /deprem iptal
 * Yazarak:  /voxbot:deprem abone 4 · /voxbot:deprem son
 * Tek dosyalı bottaki /abone, /son, /il, /iptal, /buyuk komutları VoxBot'ta /deprem altında (başka modüllerle karışmasın).
 */

const { Modul } = require("../lib/modul");

// DM ve grup odalarında herkes kendi odasını yönetir; kanal odasında yetki gerekir.
async function yetkiliMi(bot, ctx, izin) {
    if (bot.isOwner(ctx.user)) return true;
    if (!ctx.channelKey) return true;
    return bot.hasPerm(ctx, izin);
}

const KAYNAKLAR = {
    kandilli: "https://api.orhanaydogdu.com.tr/deprem/kandilli/live?limit=50",
    afad: "https://api.orhanaydogdu.com.tr/deprem/afad/live?limit=50",
};
const KONTROL_MS = 60 * 1000;
const EN_DUSUK_ESIK = 3.0;
const ESIKLER = [3, 3.5, 4, 4.5, 5, 5.5, 6, 7];
const YETKI = "manage_channel";
const ILLER = ["Adana", "Adıyaman", "Afyonkarahisar", "Ağrı", "Aksaray", "Amasya", "Ankara", "Antalya", "Ardahan", "Artvin",
    "Aydın", "Balıkesir", "Bartın", "Batman", "Bayburt", "Bilecik", "Bingöl", "Bitlis", "Bolu", "Burdur", "Bursa", "Çanakkale",
    "Çankırı", "Çorum", "Denizli", "Diyarbakır", "Düzce", "Edirne", "Elazığ", "Erzincan", "Erzurum", "Eskişehir", "Gaziantep",
    "Giresun", "Gümüşhane", "Hakkari", "Hatay", "Iğdır", "Isparta", "İstanbul", "İzmir", "Kahramanmaraş", "Karabük", "Karaman",
    "Kars", "Kastamonu", "Kayseri", "Kilis", "Kırıkkale", "Kırklareli", "Kırşehir", "Kocaeli", "Konya", "Kütahya", "Malatya",
    "Manisa", "Mardin", "Mersin", "Muğla", "Muş", "Nevşehir", "Niğde", "Ordu", "Osmaniye", "Rize", "Sakarya", "Samsun", "Şanlıurfa",
    "Siirt", "Sinop", "Şırnak", "Sivas", "Tekirdağ", "Tokat", "Trabzon", "Tunceli", "Uşak", "Van", "Yalova", "Yozgat", "Zonguldak"];

// "İZMİR", "izmir", "Izmir" aynı anahtara düşer.
const sade = (s) => String(s || "").replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase()
    .replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9 ]/g, "").trim();
const tumuMu = (s) => ["tumu", "hepsi", "tum turkiye"].indexOf(sade(s)) >= 0;
const esikYaz = (n) => n.toFixed(1);

function siddetEmoji(m) { return m >= 6 ? "🟥" : m >= 5 ? "🟧" : m >= 4 ? "🟨" : "🟩"; }
function satir(d) {
    const yakin = d.location_properties && d.location_properties.closestCity;
    const uzak = yakin ? " · " + yakin.name + "'a " + Math.round(yakin.distance / 1000) + " km" : "";
    return siddetEmoji(d.mag) + " " + d.mag.toFixed(1) + " " + d.title + " · " + d.depth + " km derinlik" + uzak +
        " · " + d.date_time.slice(11, 16) + " (" + d.provider.toUpperCase() + ")";
}

class Deprem extends Modul {
    constructor(bot) {
        super(bot, "deprem");
        this.kaynak = "kandilli"; // "kandilli" ya da "afad"
        this.sonListe = [];

        const ilSecenegi = (zorunlu) => ({
            name: "il", type: "string", description: "İl (ve 100 km yakını); \"Tümü\" bütün Türkiye", required: zorunlu, max_length: 40,
            autocomplete: (ctx) => this.ilOnerileri(ctx.focused ? ctx.focused.value : ""),
        });

        this.command("deprem", {
            description: "Deprem: son depremler ve oda bildirimi", usage: "<son [adet] | buyuk | abone [büyüklük] | il <il|tümü> | iptal>",
            options: [
                { name: "son", type: "subcommand", description: "Son depremler", options: [
                    { name: "adet", type: "integer", description: "Kaç deprem (1-10)", min: 1, max: 10 },
                ] },
                { name: "buyuk", type: "subcommand", description: "Son verideki en büyük deprem" },
                { name: "abone", type: "subcommand", description: "Bu odaya deprem bildirimi açar (Kanalı Yönet)", options: [
                    { name: "esik", type: "number", description: "En düşük büyüklük", choices: ESIKLER.map((n) => ({ name: esikYaz(n) + " ve üstü", value: n })) },
                    ilSecenegi(false),
                ] },
                { name: "il", type: "subcommand", description: "Bildirimi bir ile ya da yakınına daraltır (Kanalı Yönet)", options: [ilSecenegi(true)] },
                { name: "iptal", type: "subcommand", description: "Bu odanın bildirimini kapatır (Kanalı Yönet)" },
            ],
        }, async (ctx) => {
            const alt = ctx.isInteraction ? ctx.subcommand : String(ctx.args[0] || "son").toLowerCase();
            const o = ctx.isInteraction ? (ctx.options || {}) : {};
            const a = ctx.isInteraction ? [] : ctx.args.slice(1);
            if (alt === "son") return this.son(ctx, ctx.isInteraction ? o.adet : a[0]);
            if (alt === "buyuk" || alt === "büyük") return this.buyuk(ctx);
            if (alt !== "abone" && alt !== "il" && alt !== "iptal") return ctx.reply("Kullanım: /deprem son · buyuk · abone · il · iptal", { ephemeral: true });
            if (!await yetkiliMi(this, ctx, YETKI)) return ctx.reply("⛔ Bunun için \"Kanalı Yönet\" yetkisi gerekiyor.", { ephemeral: true });
            if (alt === "abone") return this.aboneOl(ctx, ctx.isInteraction ? o.esik : parseFloat(String(a[0] || "").replace(",", ".")), ctx.isInteraction ? o.il : "");
            if (alt === "il") return this.ilSec(ctx, ctx.isInteraction ? String(o.il || "") : a.join(" "));
            this.iptal(ctx.roomKey);
            return ctx.reply("🔕 Bu odada deprem bildirimi kapatıldı.", { ephemeral: true });
        });

        // --- ayar paneli: eşik menüsü, il filtresini kaldır, aboneliği kapat
        this.component("deprem", async (ctx) => {
            if (!(await yetkiliMi(this, ctx, YETKI))) return ctx.reply("⛔ Bu ayar için \"Kanalı Yönet\" yetkisi gerekiyor.", { ephemeral: true });
            const islem = ctx.customId.split(":")[1];
            if (islem === "iptal") {
                this.iptal(ctx.roomKey);
                return ctx.update(this.panel(null));
            }
            const a = this.abone(ctx.roomKey) || { esik: 4, il: "" };
            a.kanal = ctx.channelKey || "";
            if (islem === "esik" && ctx.values[0]) a.esik = Math.max(parseFloat(ctx.values[0]) || 4, EN_DUSUK_ESIK);
            if (islem === "tumu") a.il = "";
            this.kaydet(ctx.roomKey, a);
            return ctx.update(this.panel(a));
        });
    }

    // ---------------------------------------------------------------- işlemler (/ ve yazılı ortak)
    aboneOl(ctx, girdi, il) {
        const eski = this.abone(ctx.roomKey);
        const esik = Math.max(girdi || (eski ? eski.esik : 4), EN_DUSUK_ESIK);
        const a = eski || { esik, il: "" };
        a.esik = esik;
        a.kanal = ctx.channelKey || "";
        if (il) a.il = tumuMu(il) ? "" : this.ilAdi(il);
        this.kaydet(ctx.roomKey, a);
        const p = this.panel(a);
        p.content = "✅ Bu odaya " + esikYaz(esik) + " ve üstü depremler yazılacak." + (a.il ? " (Yalnız " + a.il + ")" : "") + "\n" + p.content;
        return ctx.reply(p, { ephemeral: true });
    }
    ilSec(ctx, il) {
        const a = this.abone(ctx.roomKey);
        if (!a) return ctx.reply("Önce /deprem abone ile bu odaya bildirimi aç.", { ephemeral: true });
        il = String(il || "").trim();
        if (!il) return ctx.reply("İl yaz, ör. /deprem il İzmir (tümü: bütün Türkiye)", { ephemeral: true });
        a.il = tumuMu(il) ? "" : this.ilAdi(il);
        this.kaydet(ctx.roomKey, a);
        return ctx.reply(a.il ? "✅ Yalnız " + a.il + " ve 100 km yakınındaki depremler." : "✅ Tüm Türkiye.", { ephemeral: true });
    }
    async son(ctx, adetGirdi) {
        const adet = Math.min(Math.max(parseInt(adetGirdi) || 5, 1), 10);
        const liste = await this.getir();
        if (!liste) return ctx.reply("Deprem verisi şu an alınamıyor, biraz sonra dene.", { ephemeral: true });
        return ctx.reply("🌍 Son " + adet + " deprem (" + this.kaynak.toUpperCase() + "):\n" + liste.slice(0, adet).map(satir).join("\n"));
    }
    async buyuk(ctx) {
        const liste = await this.getir();
        if (!liste || !liste.length) return ctx.reply("Deprem verisi şu an alınamıyor.", { ephemeral: true });
        const enb = liste.reduce((a, b) => (b.mag > a.mag ? b : a));
        return ctx.reply("📈 Son verideki en büyük deprem:\n" + satir(enb));
    }

    /** VoxBot panelinden açılınca gösterilecek not. */
    modulAcildi() { return "Bildirim almak istediğin odada /deprem abone yaz."; }

    abone(oda) { return this.getState(oda, "aboneler"); }
    kaydet(oda, a) { this.setState(oda, a, true, "aboneler"); }
    iptal(oda) { this.deleteState(oda, "aboneler"); this.saveState(); }

    panel(a) {
        if (!a) {
            return {
                content: "🔕 Bu odada deprem bildirimi kapalı.",
                components: [new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId("deprem:abone").setLabel("Bu odaya bildirim aç").setStyle(ButtonStyle.Success).setEmoji("🌍"))],
            };
        }
        const menu = new StringSelectMenuBuilder().setCustomId("deprem:esik").setPlaceholder("En düşük büyüklük")
            .addOptions(ESIKLER.map((n) => ({ label: esikYaz(n) + " ve üstü", value: String(n), default: n === a.esik })));
        const dugmeler = new ActionRowBuilder();
        if (a.il) dugmeler.addComponents(new ButtonBuilder().setCustomId("deprem:tumu").setLabel("Tüm Türkiye").setStyle(ButtonStyle.Secondary));
        dugmeler.addComponents(new ButtonBuilder().setCustomId("deprem:iptal").setLabel("Bildirimi kapat").setStyle(ButtonStyle.Danger).setEmoji("🔕"));
        return {
            content: "🌍 Deprem bildirimi açık · " + esikYaz(a.esik) + " ve üstü · " + (a.il ? a.il + " ve 100 km yakını" : "tüm Türkiye") +
                "\nİl seçmek için: /deprem il",
            components: [new ActionRowBuilder().addComponents(menu), dugmeler],
        };
    }

    ilOnerileri(yazilan) {
        const q = sade(yazilan);
        const bas = ILLER.filter((i) => sade(i).indexOf(q) === 0);
        const ic = ILLER.filter((i) => sade(i).indexOf(q) > 0);
        const liste = bas.concat(ic).slice(0, 24).map((i) => ({ name: i, value: i }));
        if (!q || "tumu".indexOf(q) === 0) liste.unshift({ name: "Tümü (bütün Türkiye)", value: "tümü" });
        return liste.slice(0, 25);
    }
    ilAdi(yazilan) {
        const q = sade(yazilan);
        return ILLER.filter((i) => sade(i) === q)[0] || String(yazilan).trim().slice(0, 40);
    }

    async getir() {
        const r = await this.fetch(KAYNAKLAR[this.kaynak] || KAYNAKLAR.kandilli);
        if (!r.ok || !r.json || !Array.isArray(r.json.result)) {
            console.warn("Deprem verisi alınamadı: " + (r.error || r.status));
            return null;
        }
        this.sonListe = r.json.result;
        return this.sonListe;
    }

    ilUyuyorMu(d, il) {
        if (!il) return true;
        const k = sade(il);
        const lp = d.location_properties || {};
        const adlar = [];
        if (lp.epiCenter) adlar.push(lp.epiCenter.name);
        (lp.closestCities || []).forEach((c) => { if (c.distance <= 100000) adlar.push(c.name); });
        if (d.title) adlar.push(d.title);
        return adlar.some((a) => sade(a).indexOf(k) >= 0);
    }

    async kontrol() {
        const liste = await this.getir();
        if (!liste) return;
        const gorulen = this.getState("gorulen") || [];
        const ilkCalisma = gorulen.length === 0;
        const yeniler = liste.filter((d) => gorulen.indexOf(d.earthquake_id) < 0);
        this.setState("gorulen", liste.map((d) => d.earthquake_id).slice(0, 200), true);
        if (ilkCalisma || !yeniler.length) return; // ilk açılışta eski depremleri yağdırma

        const aboneler = this.stateKeys("aboneler");
        for (const d of yeniler.reverse()) {
            if (d.mag < EN_DUSUK_ESIK) continue;
            for (const oda of aboneler) {
                const a = this.abone(oda);
                if (!a || d.mag < a.esik || !this.ilUyuyorMu(d, a.il)) continue;
                if (a.kanal && !this.acik(a.kanal)) continue; // modül o kanalda kapatıldı
                this.sendMessage((d.mag >= 5 ? "🚨 DEPREM\n" : "🌍 Deprem\n") + satir(d), oda);
            }
        }
    }

    onReady(info) {
        if (info.reconnected) return;
        this.kontrol();
        this.every(KONTROL_MS, () => this.kontrol());
        console.info("Deprem: abone oda " + this.stateKeys("aboneler").length);
    }
}

module.exports = Deprem;
