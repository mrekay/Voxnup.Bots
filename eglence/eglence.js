/// <reference path="./voxbot.d.ts" />
/*
 * Eğlence — Voxnup açık kaynak bot (MIT)
 * Zar, yazı-tura, seçim, anket, bilgi yarışması ve mesaj seviyesi (XP).
 *
 *   !zar [yüz]   !yazitura   !sec elma | armut | muz   !8top <soru>
 *   !anket "Soru?" "Seçenek 1" "Seçenek 2" ...   !oy <no>   !anketbitir
 *   !bilgi   (30 sn içinde ilk doğru cevap puan alır)   !puan   !liderler
 *   !seviye [@kişi]   !siralama
 * Bot Manager 2.1+ ile çalışır.
 */

function etiket(bot, u) {
    if (typeof bot.mention === "function") return bot.mention(u);
    return u && u.username ? "@" + u.username : ((u && u.displayName) || "?");
}
const kapsam = (ctx) => ctx.channelKey || ctx.roomKey;
const rastgele = (n) => Math.floor(Math.random() * n);
const sade = (s) => String(s).replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase().replace(/[^a-zçğıöşü0-9 ]/g, "").replace(/\s+/g, " ").trim();

// ---------------------------------------------------------------- bilgi yarışması
// Kendi sorularını eklemek için listeye { s: "soru", c: ["cevap", "diğer yazılış"] } ekle.
const SORULAR = [
    { s: "Türkiye'nin başkenti neresidir?", c: ["ankara"] },
    { s: "Bir yılda kaç gün vardır? (artık yıl değil)", c: ["365"] },
    { s: "Dünyanın en büyük okyanusu hangisidir?", c: ["büyük okyanus", "pasifik", "pasifik okyanusu"] },
    { s: "Suyun kimyasal formülü nedir?", c: ["h2o"] },
    { s: "Güneş sistemindeki en büyük gezegen hangisidir?", c: ["jüpiter", "jupiter"] },
    { s: "İstanbul hangi yıl fethedildi?", c: ["1453"] },
    { s: "Bir futbol takımında sahada kaç oyuncu bulunur?", c: ["11", "on bir", "onbir"] },
    { s: "Mona Lisa tablosunu kim yaptı?", c: ["leonardo da vinci", "da vinci", "leonardo"] },
    { s: "Türkiye'nin en yüksek dağı hangisidir?", c: ["ağrı", "ağrı dağı", "agri"] },
    { s: "Satrançta tahtada kaç kare vardır?", c: ["64"] },
    { s: "Işık hızı saniyede yaklaşık kaç km'dir? (bin cinsinden, ör. 300)", c: ["300", "300000", "300 bin"] },
    { s: "Bir gökkuşağında kaç renk vardır?", c: ["7", "yedi"] },
    { s: "Türk alfabesinde kaç harf vardır?", c: ["29", "yirmi dokuz"] },
    { s: "Kırmızı gezegen olarak bilinen gezegen hangisidir?", c: ["mars"] },
    { s: "Nutuk'u kim yazdı?", c: ["atatürk", "mustafa kemal atatürk", "mustafa kemal"] },
    { s: "İnsan vücudundaki en büyük organ hangisidir?", c: ["deri", "cilt"] },
    { s: "Bir saatte kaç saniye vardır?", c: ["3600"] },
    { s: "Kapadokya hangi ildedir? (en bilinen)", c: ["nevşehir", "nevsehir"] },
    { s: "Elektrik akımının birimi nedir?", c: ["amper"] },
    { s: "En küçük asal sayı kaçtır?", c: ["2", "iki"] },
    { s: "Van Gölü hangi bölgededir?", c: ["doğu anadolu", "doğu anadolu bölgesi"] },
    { s: "Yazıyı ilk kullanan uygarlık olarak bilinen uygarlık hangisidir?", c: ["sümerler", "sümer"] },
    { s: "Bir düzinede kaç tane vardır?", c: ["12", "on iki", "oniki"] },
    { s: "Dünyanın uydusunun adı nedir?", c: ["ay"] },
    { s: "Piyanoda kaç tuş vardır?", c: ["88"] },
];
const BILGI_SURE_MS = 30 * 1000;

const SEKIZ_TOP = ["Kesinlikle evet.", "Hiç sanmıyorum.", "Belki...", "Şimdilik söyleyemem.", "Büyük ihtimalle.",
    "Bence hayır.", "Yıldızlar evet diyor.", "Tekrar sor.", "Buna hiç güvenme.", "Şüphesiz!"];

// ---------------------------------------------------------------- seviye
const XP_BEKLEME_MS = 60 * 1000;     // dakikada en çok bir kez XP
const seviyeIcinXp = (s) => 5 * s * s + 50 * s + 100;
function seviyeHesapla(xp) {
    let s = 0;
    while (xp >= seviyeIcinXp(s)) { xp -= seviyeIcinXp(s); s++; }
    return { seviye: s, artan: xp, gereken: seviyeIcinXp(s) };
}
const cubuk = (a, b) => { const n = Math.round((a / b) * 10); return "▰".repeat(n) + "▱".repeat(10 - n); };

class Eglence extends VoxBot {
    constructor() {
        super();
        this.name = "eglence";
        this.version = "1.0.0";
        this.description = "Zar, anket, bilgi yarışması, seviye sistemi.";
        this.prefix = "!";
        this.bilgiler = new Map();   // roomKey -> { soru, bitis, zamanlayici }
        this.sonXp = new Map();      // kapsam|userKey -> zaman

        this.command("zar", { description: "Zar atar", usage: "[yüz sayısı]", cooldown: 2 }, (ctx) => {
            const yuz = Math.min(Math.max(parseInt(ctx.args[0]) || 6, 2), 1000);
            ctx.reply("🎲 " + ctx.user.displayName + ": " + (rastgele(yuz) + 1) + (yuz !== 6 ? " (1-" + yuz + ")" : ""));
        });
        this.command("yazitura", { description: "Yazı mı tura mı?", aliases: ["yazıtura", "yt"], cooldown: 2 }, (ctx) => {
            ctx.reply("🪙 " + (rastgele(2) ? "Yazı" : "Tura") + "!");
        });
        this.command("sec", { description: "Seçeneklerden birini seçer", usage: "a | b | c", minArgs: 1, aliases: ["seç"], cooldown: 2 }, (ctx) => {
            const s = ctx.rawArgs.split(/\s*[|,]\s*|\s+veya\s+/).filter(Boolean);
            if (s.length < 2) return ctx.reply("En az iki seçenek yaz: !sec pizza | döner");
            ctx.reply("🤔 Benim seçimim: " + s[rastgele(s.length)]);
        });
        this.command("8top", { description: "Sihirli 8 top", usage: "<soru>", minArgs: 1, cooldown: 3 }, (ctx) => {
            ctx.reply("🎱 " + SEKIZ_TOP[rastgele(SEKIZ_TOP.length)]);
        });

        // --- anket (oda başına bir aktif anket)
        this.command("anket", { description: "Anket başlatır", usage: "\"Soru?\" \"Seçenek 1\" \"Seçenek 2\" ...", minArgs: 3, cooldown: 10 }, (ctx) => {
            if (this.getState(ctx.roomKey, "anketler")) return ctx.reply("Bu odada zaten açık bir anket var. Bitirmek için !anketbitir");
            const [soru, ...secenekler] = ctx.args;
            if (secenekler.length > 10) return ctx.reply("En fazla 10 seçenek olabilir.");
            const anket = { soru, secenekler, oylar: {}, acan: ctx.user.userKey, acanAd: ctx.user.displayName, t: Date.now() };
            this.setState(ctx.roomKey, anket, true, "anketler");
            ctx.reply("📊 " + soru + "\n" + secenekler.map((s, i) => (i + 1) + ") " + s).join("\n") + "\nOy vermek için: !oy <numara>");
        });
        this.command("oy", { description: "Ankette oy verir", usage: "<numara>", minArgs: 1 }, (ctx) => {
            const a = this.getState(ctx.roomKey, "anketler");
            if (!a) return ctx.reply("Bu odada açık anket yok.");
            const n = parseInt(ctx.args[0]);
            if (!(n >= 1 && n <= a.secenekler.length)) return ctx.reply("1 ile " + a.secenekler.length + " arasında bir numara yaz.");
            const degisti = a.oylar[ctx.user.userKey] !== undefined;
            a.oylar[ctx.user.userKey] = n - 1;
            this.setState(ctx.roomKey, a, true, "anketler");
            ctx.reply("🗳️ " + ctx.user.displayName + (degisti ? " oyunu değiştirdi." : " oy verdi.") + " (" + Object.keys(a.oylar).length + " oy)");
        });
        this.command("anketbitir", { description: "Anketi bitirir ve sonuçları yazar (açan kişi)" }, async (ctx) => {
            const a = this.getState(ctx.roomKey, "anketler");
            if (!a) return ctx.reply("Bu odada açık anket yok.");
            const yetkili = a.acan === ctx.user.userKey || this.isOwner(ctx.user) ||
                (typeof this.hasPerm === "function" && await this.hasPerm(ctx, "manage_messages"));
            if (!yetkili) return ctx.reply("Anketi yalnız açan kişi ya da moderatör bitirebilir.");
            this.deleteState(ctx.roomKey, "anketler");
            this.saveState();
            ctx.reply(this.anketSonucu(a));
        });
        this.command("anketdurum", { description: "Açık anketin şu anki sonuçları" }, (ctx) => {
            const a = this.getState(ctx.roomKey, "anketler");
            ctx.reply(a ? this.anketSonucu(a, true) : "Bu odada açık anket yok.");
        });

        // --- bilgi yarışması
        this.command("bilgi", { description: "Bilgi sorusu sorar", aliases: ["soru"], cooldown: 5 }, (ctx) => {
            if (this.bilgiler.has(ctx.roomKey)) return ctx.reply("Önce şu anki soruyu bilin! ⏳");
            const soru = SORULAR[rastgele(SORULAR.length)];
            const oda = ctx.roomKey, k = kapsam(ctx);
            const zamanlayici = this.after(BILGI_SURE_MS, () => {
                if (!this.bilgiler.has(oda)) return;
                this.bilgiler.delete(oda);
                this.sendMessage("⌛ Süre doldu! Doğru cevap: " + soru.c[0], oda);
            });
            this.bilgiler.set(oda, { soru, kapsam: k, zamanlayici });
            ctx.reply("❓ " + soru.s + " (" + BILGI_SURE_MS / 1000 + " sn)");
        });
        this.command("puan", { description: "Bilgi yarışması puanın" }, (ctx) => {
            const p = (this.getState(kapsam(ctx), "bilgi") || {})[ctx.user.userKey];
            ctx.reply("🏅 " + ctx.user.displayName + ": " + (p ? p.puan : 0) + " puan");
        });
        this.command("liderler", { description: "Bilgi yarışması sıralaması" }, (ctx) => {
            ctx.reply(this.siralamaMetni(this.getState(kapsam(ctx), "bilgi") || {}, "puan", "🏆 Bilgi yarışması", (v) => v.puan + " puan"));
        });

        // --- seviye
        this.command("seviye", { description: "Mesaj seviyen", usage: "[@kişi]", aliases: ["level", "rank"] }, (ctx) => {
            const hedef = ctx.message.mentions[0] || ctx.user.userKey;
            const v = (this.getState(kapsam(ctx), "seviye") || {})[hedef];
            if (!v) return ctx.reply("Henüz XP yok. Sohbet ettikçe kazanılır.");
            const s = seviyeHesapla(v.xp);
            ctx.reply("⭐ " + v.ad + " · Seviye " + s.seviye + "\n" + cubuk(s.artan, s.gereken) + " " + s.artan + "/" + s.gereken + " XP");
        });
        this.command("siralama", { description: "Seviye sıralaması", aliases: ["sıralama", "top"] }, (ctx) => {
            ctx.reply(this.siralamaMetni(this.getState(kapsam(ctx), "seviye") || {}, "xp", "⭐ Seviye sıralaması", (v) => "Seviye " + seviyeHesapla(v.xp).seviye));
        });
    }

    anketSonucu(a, araSonuc) {
        const sayilar = a.secenekler.map(() => 0);
        Object.keys(a.oylar).forEach((k) => sayilar[a.oylar[k]]++);
        const toplam = sayilar.reduce((x, y) => x + y, 0);
        const enCok = Math.max.apply(null, sayilar);
        return (araSonuc ? "📊 Ara sonuç: " : "📊 Anket bitti: ") + a.soru + "\n" + a.secenekler.map((s, i) => {
            const yuzde = toplam ? Math.round((sayilar[i] / toplam) * 100) : 0;
            return (sayilar[i] === enCok && toplam ? "👑 " : "   ") + s + " — " + cubuk(sayilar[i], toplam || 1) + " %" + yuzde + " (" + sayilar[i] + ")";
        }).join("\n") + "\nToplam " + toplam + " oy";
    }

    siralamaMetni(tablo, alan, baslik, yaz) {
        const l = Object.keys(tablo).map((k) => tablo[k]).sort((a, b) => b[alan] - a[alan]).slice(0, 10);
        if (!l.length) return baslik + ": henüz kimse yok.";
        const madalya = ["🥇", "🥈", "🥉"];
        return baslik + "\n" + l.map((v, i) => (madalya[i] || (i + 1) + ".") + " " + v.ad + " — " + yaz(v)).join("\n");
    }

    onMessage(text, user, roomKey, channelKey, msg) {
        if (msg.isSystem || !text) return;
        const k = channelKey || roomKey;

        // bilgi yarışması cevabı
        const b = this.bilgiler.get(roomKey);
        if (b && b.soru.c.some((c) => sade(text) === sade(c))) {
            this.bilgiler.delete(roomKey);
            this.cancel(b.zamanlayici);
            const tablo = this.getState(b.kapsam, "bilgi") || {};
            const v = tablo[user.userKey] || { ad: user.displayName, puan: 0 };
            v.puan++; v.ad = user.displayName;
            tablo[user.userKey] = v;
            this.setState(b.kapsam, tablo, false, "bilgi");
            msg.reply("✅ Doğru! " + etiket(this, user) + " +1 puan (toplam " + v.puan + ")");
        }

        // XP — dakikada bir, kısa mesajlar sayılmaz
        if (text.trim().length < 3) return;
        const xk = k + "|" + user.userKey;
        const simdi = Date.now();
        if (simdi - (this.sonXp.get(xk) || 0) < XP_BEKLEME_MS) return;
        this.sonXp.set(xk, simdi);
        if (this.sonXp.size > 20000) this.sonXp.clear();

        const tablo = this.getState(k, "seviye") || {};
        const v = tablo[user.userKey] || { ad: user.displayName, xp: 0 };
        const once = seviyeHesapla(v.xp).seviye;
        v.xp += 15 + rastgele(11);
        v.ad = user.displayName;
        tablo[user.userKey] = v;
        this.setState(k, tablo, false, "seviye");
        const sonra = seviyeHesapla(v.xp).seviye;
        if (sonra > once) msg.reply("🎉 " + etiket(this, user) + " seviye atladı: " + sonra + "!");
    }

    onCommand() { } // başka botların "!" komutlarına karışma
}

globalThis.bot_instance = new Eglence();
