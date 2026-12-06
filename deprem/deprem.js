/// <reference path="./voxbot.d.ts" />
/*
 * Deprem — Voxnup açık kaynak bildirim botu (MIT)
 * Kandilli ve AFAD verilerini izler; eşiği geçen depremi abone odalara yazar.
 * Veri: api.orhanaydogdu.com.tr (Kandilli + AFAD'ın açık JSON aynası).
 *
 * / menüsünden:  /abone esik:4 il:İzmir   → bu odaya 4.0 ve üstü depremler (ayar paneli açılır)
 *                /son  /buyuk  /il  /iptal
 * Yazarak da olur:  /deprem:abone 4 · /deprem:son · /deprem:yardim
 * Bot Manager 3.0+ ile çalışır.
 */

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

class Deprem extends VoxBot {
    constructor() {
        super();
        this.name = "deprem";
        this.version = "1.1.0";
        this.description = "Kandilli/AFAD deprem bildirimleri.";
        this.prefix = null;
        this.kaynak = "kandilli"; // "kandilli" ya da "afad"
        this.sonListe = [];

        const ilSecenegi = (zorunlu) => ({
            name: "il", type: "string", description: "İl (ve 100 km yakını); \"Tümü\" bütün Türkiye", required: zorunlu, max_length: 40,
            autocomplete: (ctx) => this.ilOnerileri(ctx.focused ? ctx.focused.value : ""),
        });

        this.command("abone", {
            description: "Bu odaya deprem bildirimi açar", usage: "[en düşük büyüklük, ör. 4]",
            requiredPerm: YETKI, ephemeral: true,
            options: [
                { name: "esik", type: "number", description: "En düşük büyüklük", choices: ESIKLER.map((n) => ({ name: esikYaz(n) + " ve üstü", value: n })) },
                ilSecenegi(false),
            ],
        }, async (ctx) => {
            if (!ctx.isInteraction && !await yetkiliMi(this, ctx, YETKI)) return ctx.reply("⛔ Bunun için \"Kanalı Yönet\" yetkisi gerekiyor.");
            const eski = this.abone(ctx.roomKey);
            const girdi = ctx.isInteraction ? ctx.options.esik : parseFloat(String(ctx.args[0] || "").replace(",", "."));
            const esik = Math.max(girdi || (eski ? eski.esik : 4), EN_DUSUK_ESIK);
            const a = eski || { esik, il: "" };
            a.esik = esik;
            const il = ctx.isInteraction ? ctx.options.il : "";
            if (il) a.il = tumuMu(il) ? "" : this.ilAdi(il);
            this.kaydet(ctx.roomKey, a);
            const p = this.panel(a);
            p.content = "✅ Bu odaya " + esikYaz(esik) + " ve üstü depremler yazılacak." + (a.il ? " (Yalnız " + a.il + ")" : "") + "\n" + p.content;
            return ctx.reply(p);
        });

        this.command("il", {
            description: "Bildirimi bir ile ya da yakınına daraltır", usage: "<il | tümü>", minArgs: 1,
            requiredPerm: YETKI, ephemeral: true, options: [ilSecenegi(true)],
        }, async (ctx) => {
            if (!ctx.isInteraction && !await yetkiliMi(this, ctx, YETKI)) return ctx.reply("⛔ Yetkin yok.");
            const a = this.abone(ctx.roomKey);
            if (!a) return ctx.reply("Önce /abone ile bu odaya bildirimi aç.");
            const il = (ctx.isInteraction ? String(ctx.options.il || "") : ctx.rawArgs).trim();
            a.il = tumuMu(il) ? "" : this.ilAdi(il);
            this.kaydet(ctx.roomKey, a);
            ctx.reply(a.il ? "✅ Yalnız " + a.il + " ve 100 km yakınındaki depremler." : "✅ Tüm Türkiye.");
        });

        this.command("iptal", { description: "Bu odanın aboneliğini kapatır", requiredPerm: YETKI, ephemeral: true, slash: true }, async (ctx) => {
            if (!ctx.isInteraction && !await yetkiliMi(this, ctx, YETKI)) return ctx.reply("⛔ Yetkin yok.");
            this.iptal(ctx.roomKey);
            ctx.reply("🔕 Bu odada deprem bildirimi kapatıldı.");
        });

        this.command("son", {
            description: "Son depremler", usage: "[adet, en çok 10]", cooldown: 10,
            options: [{ name: "adet", type: "integer", description: "Kaç deprem (1-10)", min: 1, max: 10 }],
        }, async (ctx) => {
            const adet = Math.min(Math.max(parseInt(ctx.isInteraction ? ctx.options.adet : ctx.args[0]) || 5, 1), 10);
            const liste = await this.getir();
            if (!liste) return ctx.reply("Deprem verisi şu an alınamıyor, biraz sonra dene.", { ephemeral: true });
            ctx.reply("🌍 Son " + adet + " deprem (" + this.kaynak.toUpperCase() + "):\n" + liste.slice(0, adet).map(satir).join("\n"));
        });

        this.command("buyuk", { description: "Son verideki en büyük deprem", cooldown: 10, slash: true }, async (ctx) => {
            const liste = await this.getir();
            if (!liste || !liste.length) return ctx.reply("Deprem verisi şu an alınamıyor.", { ephemeral: true });
            const enb = liste.reduce((a, b) => (b.mag > a.mag ? b : a));
            ctx.reply("📈 Son verideki en büyük deprem:\n" + satir(enb));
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
            if (islem === "esik" && ctx.values[0]) a.esik = Math.max(parseFloat(ctx.values[0]) || 4, EN_DUSUK_ESIK);
            if (islem === "tumu") a.il = "";
            this.kaydet(ctx.roomKey, a);
            return ctx.update(this.panel(a));
        });
    }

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
                "\nİl seçmek için: /il",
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
                this.sendMessage((d.mag >= 5 ? "🚨 DEPREM\n" : "🌍 Deprem\n") + satir(d), oda);
            }
        }
    }

    onReady(info) {
        if (info.reconnected) return;
        this.kontrol();
        this.every(KONTROL_MS, () => this.kontrol());
        console.info("Deprem hazır. Abone oda: " + this.stateKeys("aboneler").length);
    }
}

globalThis.bot_instance = new Deprem();
