/// <reference path="./voxbot.d.ts" />
/*
 * Piyasa — Voxnup açık kaynak bot (MIT)
 * Döviz, altın ve kripto fiyatları; isteğe bağlı her sabah piyasa özeti.
 * Veri: finans.truncgil.com (döviz/altın, TL), api.coingecko.com (kripto).
 *
 * Komutlar: !dolar !euro !sterlin !altin !ceyrek !gumus !btc !eth !kur <kod> !piyasa
 * Sabah özeti: /piyasa:ozet 09:00   (kapatmak için /piyasa:ozet kapat)
 * Bot Manager 2.1+ ile çalışır.
 */

async function yetkiliMi(bot, ctx, izin) {
    if (bot.isOwner(ctx.user)) return true;
    if (!ctx.channelKey) return true;
    if (typeof bot.getMemberPerms !== "function") return false;
    try {
        const p = await bot.getMemberPerms(ctx.roomKey, ctx.user.userKey);
        return !!p && (p.isOwner || p.isAdmin || p.perms.indexOf("administrator") >= 0 || p.perms.indexOf(izin) >= 0);
    } catch (_) { return false; }
}

const DOVIZ_URL = "https://finans.truncgil.com/v4/today.json";
const KRIPTO_URL = "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,tether&vs_currencies=usd,try&include_24hr_change=true";
const ONBELLEK_MS = 60 * 1000;
const SAAT_DILIMI = 3; // Türkiye UTC+3 — özet saatleri buna göre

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

class Piyasa extends VoxBot {
    constructor() {
        super();
        this.name = "piyasa";
        this.version = "1.0.0";
        this.description = "Döviz, altın ve kripto fiyatları.";
        this.prefix = "!";
        this.onbellek = {};

        for (const ad of Object.keys(KALEMLER)) {
            const k = KALEMLER[ad];
            const takma = ad === "altin" ? ["altın", "gram"] : ad === "gumus" ? ["gümüş"] : ad === "ceyrek" ? ["çeyrek"] : ad === "dolar" ? ["usd"] : ad === "euro" ? ["eur", "avro"] : [];
            this.command(ad, { description: k.ad, aliases: takma, cooldown: 5 }, async (ctx) => {
                const v = await this.doviz();
                const x = v && v[k.kod];
                if (!this.gecerli(x)) return ctx.reply("Veri şu an alınamıyor, biraz sonra dene.");
                ctx.reply(this.dovizSatiri(k, x));
            });
        }
        for (const ad of Object.keys(KRIPTOLAR)) {
            this.command(ad, { description: KRIPTOLAR[ad][1], cooldown: 5 }, async (ctx) => {
                const v = await this.kripto();
                const x = v && v[KRIPTOLAR[ad][0]];
                if (!x) return ctx.reply("Kripto verisi şu an alınamıyor.");
                ctx.reply(this.kriptoSatiri(ad, x));
            });
        }

        this.command("kur", { description: "Herhangi bir döviz (ör. JPY, CHF, AZN)", usage: "<kod>", minArgs: 1, cooldown: 5 }, async (ctx) => {
            const kod = ctx.args[0].toUpperCase();
            const v = await this.doviz();
            if (!v) return ctx.reply("Veri şu an alınamıyor, biraz sonra dene.");
            const x = v[kod];
            if (!x || x.Type !== "Currency") return ctx.reply("\"" + kod + "\" bulunamadı. Örnek: !kur CHF");
            if (!this.gecerli(x)) return ctx.reply("Veri şu an alınamıyor, biraz sonra dene.");
            ctx.reply(this.dovizSatiri({ ad: kod, emoji: "💱" }, x));
        });

        this.command("piyasa", { description: "Kısa piyasa özeti", cooldown: 15 }, async (ctx) => {
            ctx.reply(await this.ozetMetni());
        });

        this.command("ozet", { description: "Her gün bu odaya özet atar", usage: "<SS:DD | kapat>", minArgs: 1 }, async (ctx) => {
            if (!await yetkiliMi(this, ctx, "manage_channel")) return ctx.reply("⛔ Bunun için \"Kanalı Yönet\" yetkisi gerekiyor.");
            if (ctx.args[0].toLowerCase() === "kapat") {
                this.deleteState(ctx.roomKey, "ozetler");
                this.saveState();
                return ctx.reply("🔕 Günlük özet kapatıldı.");
            }
            const m = /^(\d{1,2})[:.](\d{2})$/.exec(ctx.args[0]);
            if (!m || +m[1] > 23 || +m[2] > 59) return ctx.reply("Saat SS:DD biçiminde olmalı, ör. 09:00");
            const saat = ("0" + m[1]).slice(-2) + ":" + m[2];
            this.setState(ctx.roomKey, { saat, son: "" }, true, "ozetler");
            ctx.reply("✅ Her gün " + saat + "'da bu odaya piyasa özeti gelecek (hafta sonu hariç).");
        });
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

    async ozetMetni() {
        const [v, k] = [await this.doviz(), await this.kripto()];
        const satirlar = [];
        for (const ad of ["dolar", "euro", "altin", "ceyrek", "gumus", "brent"]) {
            const x = v && v[KALEMLER[ad].kod];
            if (this.gecerli(x)) satirlar.push(this.dovizSatiri(KALEMLER[ad], x));
        }
        if (k && k.bitcoin) satirlar.push(this.kriptoSatiri("btc", k.bitcoin));
        if (!satirlar.length) return "Piyasa verisi şu an alınamıyor.";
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
            const fark = dakika(s.saat) - dakika(o.saat);
            if (fark < 0 || fark > 60) continue; // bot geç açıldıysa o günü atla
            o.son = s.gun;
            this.setState(oda, o, true, "ozetler");
            this.sendMessage("☀️ Günaydın! " + await this.ozetMetni(), oda);
        }
    }

    onReady(info) {
        if (!info.reconnected) this.every(30 * 1000, () => this.ozetZamani());
    }

    // "!" önekini kullanan başka botların komutlarına "bilinmeyen komut" deme.
    onCommand() { }
}

globalThis.bot_instance = new Piyasa();
