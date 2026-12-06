/// <reference path="../../voxbot.d.ts" />
/*
 * VoxBot · Piyasa modülü (Piyasa botundan, MIT)
 * Döviz, altın ve kripto fiyatları; isteğe bağlı her sabah piyasa özeti.
 * Veri: finans.truncgil.com (döviz/altın, TL), api.coingecko.com (kripto).
 *
 * / menüsünden: /fiyat kalem:<seç>  /kur kod:<CHF>  /piyasa  /piyasaozet saat:09:00   (yanıtlarda "Yenile" düğmesi)
 * Yazarak: !dolar !euro !sterlin !altin !ceyrek !gumus !btc !eth !kur <kod> !piyasa !ozet <SS:DD | kapat>
 * Tek dosyalı bottaki /ozet, VoxBot'ta /piyasaozet (genel bir ad; başka modüllerle karışmasın).
 */

const { Modul } = require("../lib/modul");

// DM ve grup odalarında herkes kendi odasını yönetir; kanal odasında yetki gerekir.
async function yetkiliMi(bot, ctx, izin) {
    if (bot.isOwner(ctx.user)) return true;
    if (!ctx.channelKey) return true;
    return bot.hasPerm(ctx, izin);
}

const DOVIZ_URL = "https://finans.truncgil.com/v4/today.json";
const KRIPTO_URL = "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,tether&vs_currencies=usd,try&include_24hr_change=true";
const ONBELLEK_MS = 60 * 1000;
const SAAT_DILIMI = 3; // Türkiye UTC+3 — özet saatleri buna göre
const YETKI = "manage_channel";

const fmt = (n, b) => {
    // Türkçe biçim (1.234,56); toLocaleString her ortamda yerel ayarı desteklemiyor.
    const s = Number(n).toFixed(b === undefined ? 2 : b);
    const [tam, ond] = s.split(".");
    return tam.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (ond ? "," + ond : "");
};
const dakika = (ss) => +ss.slice(0, 2) * 60 + +ss.slice(3, 5);
const degisim = (c) => (c === undefined || c === null ? "" : (c > 0 ? " 🔺%" : c < 0 ? " 🔻%" : " ▫️%") + fmt(Math.abs(c), 2));

const KALEMLER = {
    dolar: { kod: "USD", ad: "Dolar", emoji: "💵" },
    euro: { kod: "EUR", ad: "Euro", emoji: "💶" },
    sterlin: { kod: "GBP", ad: "Sterlin", emoji: "💷" },
    altin: { kod: "GRA", ad: "Gram altın", emoji: "🥇" },
    ceyrek: { kod: "CEYREKALTIN", ad: "Çeyrek altın", emoji: "🪙" },
    yarim: { kod: "YARIMALTIN", ad: "Yarım altın", emoji: "🪙" },
    tam: { kod: "TAMALTIN", ad: "Tam altın", emoji: "🪙" },
    gumus: { kod: "GUMUS", ad: "Gram gümüş", emoji: "🥈" },
    ons: { kod: "ONS", ad: "Ons altın ($)", emoji: "🌕" },
    brent: { kod: "BRENT", ad: "Brent petrol ($)", emoji: "🛢️" },
};
const KRIPTOLAR = { btc: ["bitcoin", "Bitcoin"], eth: ["ethereum", "Ethereum"], sol: ["solana", "Solana"], usdt: ["tether", "Tether"] };
// /kur önerileri, veri henüz gelmediyse
const SIK_KURLAR = ["USD", "EUR", "GBP", "CHF", "JPY", "CAD", "AUD", "SAR", "AED", "RUB", "AZN", "CNY", "SEK", "NOK", "DKK", "KWD", "QAR"];
const OZET_SAATLERI = ["08:00", "08:30", "09:00", "09:30", "10:00", "12:00", "18:00"];

class Piyasa extends Modul {
    constructor(bot) {
        super(bot, "piyasa");
        this.onbellek = {};

        // --- yazılı kısa komutlar: !dolar, !altin, !btc ...
        for (const ad of Object.keys(KALEMLER)) {
            const takma = ad === "altin" ? ["altın", "gram"] : ad === "gumus" ? ["gümüş"] : ad === "ceyrek" ? ["çeyrek"] : ad === "dolar" ? ["usd"] : ad === "euro" ? ["eur", "avro"] : [];
            this.command(ad, { description: KALEMLER[ad].ad, aliases: takma, cooldown: 5 }, async (ctx) => this.yanitla(ctx, "f:" + ad));
        }
        for (const ad of Object.keys(KRIPTOLAR)) {
            this.command(ad, { description: KRIPTOLAR[ad][1], cooldown: 5 }, async (ctx) => this.yanitla(ctx, "f:" + ad));
        }

        // --- / menüsü
        const kalemSecenekleri = Object.keys(KALEMLER).map((ad) => ({ name: KALEMLER[ad].ad, value: ad }))
            .concat(Object.keys(KRIPTOLAR).map((ad) => ({ name: KRIPTOLAR[ad][1] + " (" + ad.toUpperCase() + ")", value: ad })));
        this.command("fiyat", {
            description: "Döviz, altın, emtia ya da kripto fiyatı", usage: "<kalem>", cooldown: 2,
            options: [{ name: "kalem", type: "string", description: "Ne?", required: true, choices: kalemSecenekleri }],
        }, async (ctx) => {
            const ad = String(ctx.isInteraction ? ctx.options.kalem : ctx.args[0] || "").toLowerCase();
            if (!KALEMLER[ad] && !KRIPTOLAR[ad]) return ctx.reply("Örnek: !fiyat dolar · !altin · !btc", { ephemeral: true });
            return this.yanitla(ctx, "f:" + ad);
        });

        this.command("kur", {
            description: "Herhangi bir döviz (ör. JPY, CHF, AZN)", usage: "<kod>", minArgs: 1, cooldown: 5,
            options: [{ name: "kod", type: "string", description: "Döviz kodu, ör. CHF", required: true, max_length: 10,
                autocomplete: (ctx) => this.kurOnerileri(ctx.focused ? ctx.focused.value : "") }],
        }, async (ctx) => {
            const kod = String(ctx.isInteraction ? ctx.options.kod : ctx.args[0]).trim().toUpperCase();
            return this.yanitla(ctx, "k:" + kod);
        });

        this.command("piyasa", { description: "Kısa piyasa özeti", cooldown: 15, slash: true }, async (ctx) => this.yanitla(ctx, "ozet"));

        this.command("piyasaozet", {
            description: "Hafta içi her gün bu odaya piyasa özeti atar", usage: "<SS:DD | kapat>", minArgs: 1, aliases: ["ozet", "özet"],
            requiredPerm: YETKI, ephemeral: true,
            options: [{ name: "saat", type: "string", description: "SS:DD (Türkiye saati) ya da kapat", required: true, max_length: 5,
                autocomplete: (ctx) => OZET_SAATLERI.concat(["kapat"]).filter((s) => s.indexOf(String(ctx.focused ? ctx.focused.value : "")) === 0) }],
        }, async (ctx) => {
            if (!ctx.isInteraction && !await yetkiliMi(this, ctx, YETKI)) return ctx.reply("⛔ Bunun için \"Kanalı Yönet\" yetkisi gerekiyor.");
            const girdi = String(ctx.isInteraction ? ctx.options.saat : ctx.args[0]).trim().toLowerCase();
            if (girdi === "kapat") {
                this.deleteState(ctx.roomKey, "ozetler");
                this.saveState();
                return ctx.reply("🔕 Günlük özet kapatıldı.");
            }
            const m = /^(\d{1,2})[:.](\d{2})$/.exec(girdi);
            if (!m || +m[1] > 23 || +m[2] > 59) return ctx.reply("Saat SS:DD biçiminde olmalı, ör. 09:00");
            const saat = ("0" + m[1]).slice(-2) + ":" + m[2];
            this.setState(ctx.roomKey, { saat, son: "", kanal: ctx.channelKey || "" }, true, "ozetler");
            ctx.reply("✅ Her gün " + saat + "'da bu odaya piyasa özeti gelecek (hafta sonu hariç).");
        });

        // --- Yenile düğmesi: custom_id "piyasa:<f:dolar | k:CHF | ozet>"
        this.component("piyasa", async (ctx) => {
            const anahtar = ctx.customId.slice("piyasa:".length);
            const r = await this.icerik(anahtar);
            if (!r.ok) return ctx.reply(r.metin, { ephemeral: true });
            return ctx.update({ content: r.metin });
        });
    }

    // ---------------------------------------------------------------- yanıt
    async yanitla(ctx, anahtar) {
        const r = await this.icerik(anahtar);
        if (!r.ok) return ctx.reply(r.metin, { ephemeral: true });
        return ctx.reply({
            content: r.metin,
            components: [new ButtonBuilder().setCustomId("piyasa:" + anahtar).setLabel("Yenile").setStyle(ButtonStyle.Secondary).setEmoji("🔄")],
        });
    }

    /** anahtar: "f:<kalem>", "k:<KOD>" ya da "ozet". Dönüş { ok, metin }. */
    async icerik(anahtar) {
        const yok = { ok: false, metin: "Veri şu an alınamıyor, biraz sonra dene." };
        if (anahtar === "ozet") {
            const metin = await this.ozetMetni();
            return metin ? { ok: true, metin } : { ok: false, metin: "Piyasa verisi şu an alınamıyor." };
        }
        const [tur, ad] = [anahtar.slice(0, 1), anahtar.slice(2)];
        const saat = "\n🕒 " + this.simdiTR().saat;
        if (tur === "f" && KALEMLER[ad]) {
            const v = await this.doviz();
            const x = v && v[KALEMLER[ad].kod];
            return this.gecerli(x) ? { ok: true, metin: this.dovizSatiri(KALEMLER[ad], x) + saat } : yok;
        }
        if (tur === "f" && KRIPTOLAR[ad]) {
            const v = await this.kripto();
            const x = v && v[KRIPTOLAR[ad][0]];
            return x ? { ok: true, metin: this.kriptoSatiri(ad, x) + saat } : { ok: false, metin: "Kripto verisi şu an alınamıyor." };
        }
        if (tur === "k") {
            const v = await this.doviz();
            if (!v) return yok;
            const x = v[ad];
            if (!x || x.Type !== "Currency") return { ok: false, metin: "\"" + ad + "\" bulunamadı. Örnek: !kur CHF" };
            return this.gecerli(x) ? { ok: true, metin: this.dovizSatiri({ ad, emoji: "💱" }, x) + saat } : yok;
        }
        return yok;
    }

    kurOnerileri(yazilan) {
        const q = String(yazilan || "").trim().toUpperCase();
        const c = this.onbellek.doviz;
        const kodlar = c ? Object.keys(c.v).filter((k) => c.v[k] && c.v[k].Type === "Currency") : SIK_KURLAR;
        if (!c) this.doviz(); // sonraki öneriler için veriyi getir
        return kodlar.filter((k) => k.indexOf(q) === 0).slice(0, 25).map((k) => ({ name: k + (c && c.v[k].Name ? " · " + c.v[k].Name : ""), value: k }));
    }

    // Kaynak bazı kalemlerde alış/satışı boş ya da 0 gönderiyor; öyle satır gösterilmez.
    gecerli(x) { return !!x && Number(x.Selling) > 0; }

    dovizSatiri(k, x) {
        const alis = Number(x.Buying) > 0 ? x.Buying : x.Selling;
        const b = x.Selling >= 1000 ? 0 : x.Selling >= 10 ? 2 : 4;
        const birim = k.kod === "ONS" || k.kod === "BRENT" ? " $" : " ₺";
        return k.emoji + " " + k.ad + ": alış " + fmt(alis, b) + birim + " · satış " + fmt(x.Selling, b) + birim + degisim(x.Change);
    }
    kriptoSatiri(ad, x) {
        return "🪙 " + ad.toUpperCase() + ": $" + fmt(x.usd, x.usd >= 100 ? 0 : 4) + " · " + fmt(x.try, x.try >= 100 ? 0 : 2) + " ₺" + degisim(x.usd_24h_change);
    }

    async getirOnbellekli(anahtar, url) {
        const c = this.onbellek[anahtar];
        if (c && Date.now() - c.t < ONBELLEK_MS) return c.v;
        const r = await this.fetch(url, { headers: { Accept: "application/json" } });
        if (!r.ok || !r.json) { console.warn(anahtar + " alınamadı: " + (r.error || r.status)); return c ? c.v : null; }
        this.onbellek[anahtar] = { t: Date.now(), v: r.json };
        return r.json;
    }
    doviz() { return this.getirOnbellekli("doviz", DOVIZ_URL); }
    kripto() { return this.getirOnbellekli("kripto", KRIPTO_URL); }

    /** Özet metni; veri yoksa null. */
    async ozetMetni() {
        const [v, k] = [await this.doviz(), await this.kripto()];
        const satirlar = [];
        for (const ad of ["dolar", "euro", "altin", "ceyrek", "gumus", "brent"]) {
            const x = v && v[KALEMLER[ad].kod];
            if (this.gecerli(x)) satirlar.push(this.dovizSatiri(KALEMLER[ad], x));
        }
        if (k && k.bitcoin) satirlar.push(this.kriptoSatiri("btc", k.bitcoin));
        if (!satirlar.length) return null;
        return "📊 Piyasa özeti" + (v && v.Update_Date ? " (" + v.Update_Date.slice(11, 16) + ")" : "") + "\n" + satirlar.join("\n");
    }

    // Türkiye saatiyle şimdi: { gun: "2026-11-19", saat: "09:00", haftaGunu: 0-6 }
    simdiTR() {
        const d = new Date(Date.now() + SAAT_DILIMI * 3600 * 1000);
        const iki = (n) => ("0" + n).slice(-2);
        return { gun: d.getUTCFullYear() + "-" + iki(d.getUTCMonth() + 1) + "-" + iki(d.getUTCDate()), saat: iki(d.getUTCHours()) + ":" + iki(d.getUTCMinutes()), haftaGunu: d.getUTCDay() };
    }

    async ozetZamani() {
        const s = this.simdiTR();
        if (s.haftaGunu === 0 || s.haftaGunu === 6) return;
        for (const oda of this.stateKeys("ozetler")) {
            const o = this.getState(oda, "ozetler");
            if (!o || o.son === s.gun) continue;
            if (o.kanal && !this.acik(o.kanal)) continue; // modül o kanalda kapatıldı
            const fark = dakika(s.saat) - dakika(o.saat);
            if (fark < 0 || fark > 60) continue; // bot geç açıldıysa o günü atla
            o.son = s.gun;
            this.setState(oda, o, true, "ozetler");
            const metin = await this.ozetMetni();
            if (metin) this.sendMessage("☀️ Günaydın! " + metin, oda);
        }
    }

    onReady(info) {
        if (!info.reconnected) this.every(30 * 1000, () => this.ozetZamani());
    }

    /** VoxBot panelinden açılınca gösterilecek not. */
    modulAcildi() { return "Komutlar: /fiyat, /kur, /piyasa. Her sabah özet için /piyasaozet."; }
}

module.exports = Piyasa;
