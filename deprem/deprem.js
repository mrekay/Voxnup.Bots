/// <reference path="./voxbot.d.ts" />
/*
 * Deprem — Voxnup açık kaynak bildirim botu (MIT)
 * Kandilli ve AFAD verilerini izler; eşiği geçen depremi abone odalara yazar.
 * Veri: api.orhanaydogdu.com.tr (Kandilli + AFAD'ın açık JSON aynası).
 *
 * Kanalda:  /deprem:abone 4      → bu odaya 4.0 ve üstü depremler gelir
 *           /deprem:son          → son 5 deprem
 *           /deprem:yardim
 * Bot Manager 2.0+ ile çalışır (abonelik yönetimi için 2.1+ önerilir).
 */

async function yetkiliMi(bot, ctx, izin) {
    if (bot.isOwner(ctx.user)) return true;
    if (!ctx.channelKey) return true; // DM / grup: herkes kendi odasını yönetir
    if (typeof bot.getMemberPerms !== "function") return false;
    try {
        const p = await bot.getMemberPerms(ctx.roomKey, ctx.user.userKey);
        return !!p && (p.isOwner || p.perms.indexOf("administrator") >= 0 || p.perms.indexOf(izin) >= 0);
    } catch (_) { return false; }
}

const KAYNAKLAR = {
    kandilli: "https://api.orhanaydogdu.com.tr/deprem/kandilli/live?limit=50",
    afad: "https://api.orhanaydogdu.com.tr/deprem/afad/live?limit=50",
};
const KONTROL_MS = 60 * 1000;
const EN_DUSUK_ESIK = 3.0;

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
        this.version = "1.0.0";
        this.description = "Kandilli/AFAD deprem bildirimleri.";
        this.prefix = null;
        this.kaynak = "kandilli"; // "kandilli" ya da "afad"
        this.sonListe = [];

        this.command("abone", { description: "Bu odaya deprem bildirimi açar", usage: "[en düşük büyüklük, ör. 4]" }, async (ctx) => {
            if (!await yetkiliMi(this, ctx, "manage_channel")) return ctx.reply("⛔ Bunun için \"Kanalı Yönet\" yetkisi gerekiyor.");
            const esik = Math.max(parseFloat((ctx.args[0] || "4").replace(",", ".")) || 4, EN_DUSUK_ESIK);
            const abone = this.getState(ctx.roomKey, "aboneler") || { esik, il: "" };
            abone.esik = esik;
            this.setState(ctx.roomKey, abone, true, "aboneler");
            ctx.reply("✅ Bu odaya " + esik.toFixed(1) + " ve üstü depremler yazılacak." +
                (abone.il ? " (Yalnız " + abone.il + ")" : "\nYalnız bir il için: /" + this.name + ":il <il adı>"));
        });

        this.command("il", { description: "Bildirimi bir ile ya da yakınına daraltır", usage: "<il | tümü>", minArgs: 1 }, async (ctx) => {
            if (!await yetkiliMi(this, ctx, "manage_channel")) return ctx.reply("⛔ Yetkin yok.");
            const abone = this.getState(ctx.roomKey, "aboneler");
            if (!abone) return ctx.reply("Önce /" + this.name + ":abone");
            const il = ctx.rawArgs.trim();
            abone.il = /^(tümü|tumu|hepsi)$/i.test(il) ? "" : il;
            this.setState(ctx.roomKey, abone, true, "aboneler");
            ctx.reply(abone.il ? "✅ Yalnız " + abone.il + " ve 100 km yakınındaki depremler." : "✅ Tüm Türkiye.");
        });

        this.command("iptal", { description: "Bu odanın aboneliğini kapatır" }, async (ctx) => {
            if (!await yetkiliMi(this, ctx, "manage_channel")) return ctx.reply("⛔ Yetkin yok.");
            this.deleteState(ctx.roomKey, "aboneler");
            this.saveState();
            ctx.reply("🔕 Bu odada deprem bildirimi kapatıldı.");
        });

        this.command("son", { description: "Son depremler", usage: "[adet, en çok 10]", cooldown: 10 }, async (ctx) => {
            const adet = Math.min(Math.max(parseInt(ctx.args[0]) || 5, 1), 10);
            const liste = await this.getir();
            if (!liste) return ctx.reply("Deprem verisi şu an alınamıyor, biraz sonra dene.");
            ctx.reply("🌍 Son " + adet + " deprem (" + this.kaynak.toUpperCase() + "):\n" + liste.slice(0, adet).map(satir).join("\n"));
        });

        this.command("buyuk", { description: "Son 24 saatin en büyük depremi", cooldown: 10 }, async (ctx) => {
            const liste = await this.getir();
            if (!liste || !liste.length) return ctx.reply("Deprem verisi şu an alınamıyor.");
            const enb = liste.reduce((a, b) => (b.mag > a.mag ? b : a));
            ctx.reply("📈 Son verideki en büyük deprem:\n" + satir(enb));
        });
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
        const k = il.toLowerCase();
        const lp = d.location_properties || {};
        const adlar = [];
        if (lp.epiCenter) adlar.push(lp.epiCenter.name);
        (lp.closestCities || []).forEach((c) => { if (c.distance <= 100000) adlar.push(c.name); });
        if (d.title) adlar.push(d.title);
        return adlar.some((a) => String(a).toLowerCase().indexOf(k) >= 0);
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
                const a = this.getState(oda, "aboneler");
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
