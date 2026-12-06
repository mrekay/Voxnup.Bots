/// <reference path="./voxbot.d.ts" />
/*
 * Eğlence — Voxnup açık kaynak bot (MIT)
 * Zar, yazı-tura, seçim, anket, bilgi yarışması ve mesaj seviyesi (XP).
 *
 * / menüsünden: /zar /yazitura /sec /8top /anket /anketdurum /anketbitir /bilgi /puan /liderler /seviye /siralama
 * Yazarak da olur:
 *   !zar [yüz]   !yazitura   !sec elma | armut | muz   !8top <soru>
 *   !anket "Soru?" "Seçenek 1" "Seçenek 2" ...   !anketdurum   !anketbitir
 *   !bilgi   (şıklardan birine dokun ya da cevabı yaz; 30 sn içinde ilk doğru cevap puan alır)   !puan   !liderler
 *   !seviye [@kişi]   !siralama
 * Anketler Voxnup'ın yerleşik anketleridir: oy şıkka dokunarak verilir.
 * Bot Manager 3.0+ ile çalışır.
 */

const kapsam = (ctx) => ctx.channelKey || ctx.roomKey;
const rastgele = (n) => Math.floor(Math.random() * n);
const karistir = (l) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rastgele(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sade = (s) => String(s).replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase().replace(/[^a-zçğıöşü0-9 ]/g, "").replace(/\s+/g, " ").trim();

// ---------------------------------------------------------------- bilgi yarışması
// Kendi sorularını eklemek için: { s: "soru", c: ["doğru cevap", "diğer yazılış"], y: ["yanlış 1", "yanlış 2", "yanlış 3"] }
// Düğmelerde c[0] ve y'deki üç yanlış şık karışık sırayla gösterilir; yazılan cevap c'deki herhangi biriyle eşleşebilir.
const SORULAR = [
    { s: "Türkiye'nin başkenti neresidir?", c: ["Ankara"], y: ["İstanbul", "İzmir", "Bursa"] },
    { s: "Bir yılda kaç gün vardır? (artık yıl değil)", c: ["365"], y: ["360", "364", "366"] },
    { s: "Dünyanın en büyük okyanusu hangisidir?", c: ["Büyük Okyanus", "pasifik", "pasifik okyanusu"], y: ["Atlas Okyanusu", "Hint Okyanusu", "Arktik Okyanusu"] },
    { s: "Suyun kimyasal formülü nedir?", c: ["H2O"], y: ["CO2", "H2O2", "NaCl"] },
    { s: "Güneş sistemindeki en büyük gezegen hangisidir?", c: ["Jüpiter", "jupiter"], y: ["Satürn", "Neptün", "Dünya"] },
    { s: "İstanbul hangi yıl fethedildi?", c: ["1453"], y: ["1071", "1299", "1517"] },
    { s: "Bir futbol takımında sahada kaç oyuncu bulunur?", c: ["11", "on bir", "onbir"], y: ["9", "10", "12"] },
    { s: "Mona Lisa tablosunu kim yaptı?", c: ["Leonardo da Vinci", "da vinci", "leonardo"], y: ["Michelangelo", "Rafael", "Van Gogh"] },
    { s: "Türkiye'nin en yüksek dağı hangisidir?", c: ["Ağrı Dağı", "ağrı", "agri"], y: ["Erciyes", "Uludağ", "Süphan"] },
    { s: "Satrançta tahtada kaç kare vardır?", c: ["64"], y: ["32", "49", "81"] },
    { s: "Işık hızı saniyede yaklaşık kaç km'dir?", c: ["300 bin", "300", "300000"], y: ["30 bin", "150 bin", "1 milyon"] },
    { s: "Bir gökkuşağında kaç renk vardır?", c: ["7", "yedi"], y: ["5", "6", "8"] },
    { s: "Türk alfabesinde kaç harf vardır?", c: ["29", "yirmi dokuz"], y: ["26", "28", "30"] },
    { s: "Kırmızı gezegen olarak bilinen gezegen hangisidir?", c: ["Mars"], y: ["Venüs", "Merkür", "Jüpiter"] },
    { s: "Nutuk'u kim yazdı?", c: ["Atatürk", "mustafa kemal atatürk", "mustafa kemal"], y: ["Ziya Gökalp", "Namık Kemal", "Mehmet Akif Ersoy"] },
    { s: "İnsan vücudundaki en büyük organ hangisidir?", c: ["Deri", "cilt"], y: ["Karaciğer", "Akciğer", "Beyin"] },
    { s: "Bir saatte kaç saniye vardır?", c: ["3600"], y: ["360", "6000", "60"] },
    { s: "Kapadokya hangi ildedir? (en bilinen)", c: ["Nevşehir", "nevsehir"], y: ["Kayseri", "Niğde", "Aksaray"] },
    { s: "Elektrik akımının birimi nedir?", c: ["Amper"], y: ["Volt", "Ohm", "Watt"] },
    { s: "En küçük asal sayı kaçtır?", c: ["2", "iki"], y: ["1", "3", "0"] },
    { s: "Van Gölü hangi bölgededir?", c: ["Doğu Anadolu", "doğu anadolu bölgesi"], y: ["İç Anadolu", "Güneydoğu Anadolu", "Karadeniz"] },
    { s: "Yazıyı ilk kullanan uygarlık olarak bilinen uygarlık hangisidir?", c: ["Sümerler", "sümer"], y: ["Hititler", "Mısırlılar", "Urartular"] },
    { s: "Bir düzinede kaç tane vardır?", c: ["12", "on iki", "oniki"], y: ["10", "6", "20"] },
    { s: "Dünyanın uydusunun adı nedir?", c: ["Ay"], y: ["Phobos", "Titan", "Europa"] },
    { s: "Piyanoda kaç tuş vardır?", c: ["88"], y: ["64", "76", "100"] },
];
const BILGI_SURE_MS = 30 * 1000;
const HARFLER = ["A", "B", "C", "D"];

const SEKIZ_TOP = ["Kesinlikle evet.", "Hiç sanmıyorum.", "Belki...", "Şimdilik söyleyemem.", "Büyük ihtimalle.",
    "Bence hayır.", "Yıldızlar evet diyor.", "Tekrar sor.", "Buna hiç güvenme.", "Şüphesiz!"];

// ---------------------------------------------------------------- anket
const ANKET_SURELERI = [1, 4, 8, 24, 72, 168];
const sureAdi = (h) => (h < 24 ? h + " saat" : h / 24 + " gün");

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
        this.version = "1.1.0";
        this.description = "Zar, anket, bilgi yarışması, seviye sistemi.";
        this.prefix = "!";
        this.bilgiler = new Map();   // roomKey -> { tur, soru, siklar, dogru, kapsam, zamanlayici, mesaj, deneyenler }
        this.turSayac = 0;
        this.sonXp = new Map();      // kapsam|userKey -> zaman

        // --- şans oyunları
        this.command("zar", { description: "Zar atar", usage: "[yüz sayısı]", cooldown: 2,
            options: [{ name: "yuz", type: "integer", description: "Kaç yüzlü (varsayılan 6)", min: 2, max: 1000 }] }, (ctx) => {
            const yuz = Math.min(Math.max(parseInt(ctx.isInteraction ? ctx.options.yuz : ctx.args[0]) || 6, 2), 1000);
            ctx.reply("🎲 " + ctx.user.displayName + ": " + (rastgele(yuz) + 1) + (yuz !== 6 ? " (1-" + yuz + ")" : ""));
        });
        this.command("yazitura", { description: "Yazı mı tura mı?", aliases: ["yazıtura", "yt"], cooldown: 2, slash: true }, (ctx) => {
            ctx.reply("🪙 " + (rastgele(2) ? "Yazı" : "Tura") + "!");
        });
        this.command("sec", { description: "Seçeneklerden birini seçer", usage: "a | b | c", minArgs: 1, aliases: ["seç"], cooldown: 2,
            options: [{ name: "secenekler", type: "string", description: "| ya da virgülle ayır: pizza | döner | lahmacun", required: true, max_length: 500 }] }, (ctx) => {
            const s = String(ctx.isInteraction ? ctx.options.secenekler : ctx.rawArgs).split(/\s*[|,]\s*|\s+veya\s+/).filter(Boolean);
            if (s.length < 2) return ctx.reply("En az iki seçenek yaz: !sec pizza | döner", { ephemeral: true });
            ctx.reply("🤔 Benim seçimim: " + s[rastgele(s.length)]);
        });
        this.command("8top", { description: "Sihirli 8 top", usage: "<soru>", minArgs: 1, cooldown: 3,
            options: [{ name: "soru", type: "string", description: "Evet/hayır sorusu", required: true, max_length: 300 }] }, (ctx) => {
            ctx.reply((ctx.isInteraction ? "❔ " + ctx.options.soru + "\n" : "") + "🎱 " + SEKIZ_TOP[rastgele(SEKIZ_TOP.length)]);
        });

        // --- anket: Voxnup'ın yerleşik anketi (oda başına son anket hatırlanır)
        this.command("anket", {
            description: "Anket başlatır", usage: "\"Soru?\" \"Seçenek 1\" \"Seçenek 2\" ...", minArgs: 3, cooldown: 10,
            options: [
                { name: "soru", type: "string", description: "Soru", required: true, max_length: 300 },
                { name: "secenekler", type: "string", description: "2-10 seçenek, | ile ayır: Okey | Pişti | Tavla", required: true, max_length: 600 },
                { name: "coklu", type: "boolean", description: "Birden çok seçenek işaretlenebilsin" },
                { name: "sure", type: "integer", description: "Ne kadar açık kalsın (varsayılan 1 gün)", choices: ANKET_SURELERI.map((h) => ({ name: sureAdi(h), value: h })) },
            ],
        }, async (ctx) => {
            let soru, secenekler;
            if (ctx.isInteraction) {
                soru = String(ctx.options.soru || "").trim();
                secenekler = String(ctx.options.secenekler || "").split(/\s*\|\s*/);
            } else {
                [soru, ...secenekler] = ctx.args;
            }
            secenekler = secenekler.map((s) => String(s).trim()).filter(Boolean);
            const hata = this.anketHatasi(soru, secenekler);
            if (hata) return ctx.reply(hata, { ephemeral: true });
            const poll = { question: soru, answers: secenekler, multiple: !!(ctx.options && ctx.options.coklu), durationHours: (ctx.options && ctx.options.sure) || 24 };
            if (ctx.isInteraction) await ctx.defer({ ephemeral: true });
            try {
                const r = await this.sendMessage({ poll }, ctx.roomKey);
                this.setState(ctx.roomKey, { mesaj: r.messageKey, acan: ctx.user.userKey, soru }, true, "anketler");
                if (ctx.isInteraction) ctx.reply("📊 Anket açıldı (" + sureAdi(poll.durationHours) + "). Bitirmek için /anketbitir");
            } catch (e) {
                ctx.reply("Anket açılamadı: " + e.message, { ephemeral: true });
            }
        });
        this.command("oy", { description: "Ankette oy vermek için şıkka dokun", usage: "<numara>", hidden: true }, (ctx) => {
            ctx.reply("🗳️ Oy vermek için anketteki şıkka dokun.");
        });
        this.command("anketbitir", { description: "Son anketi bitirir ve sonuçları yazar (açan kişi ya da moderatör)", slash: true }, async (ctx) => {
            const a = this.getState(ctx.roomKey, "anketler");
            if (!a) return ctx.reply("Bu odada açık anket yok.", { ephemeral: true });
            const yetkili = a.acan === ctx.user.userKey || this.isOwner(ctx.user) || await this.hasPerm(ctx, "manage_messages");
            if (!yetkili) return ctx.reply("Anketi yalnız açan kişi ya da moderatör bitirebilir.", { ephemeral: true });
            this.deleteState(ctx.roomKey, "anketler");
            this.saveState();
            if (a.secenekler) return ctx.reply(this.anketSonucu(this.eskiAnket(a))); // 1.0 sürümünden kalan anket
            try {
                const r = await this.endPoll(a.mesaj);
                ctx.reply(r.poll ? this.anketSonucu(r.poll) : "📊 Anket bitti.");
            } catch (e) {
                ctx.reply("Anket bitirilemedi: " + e.message, { ephemeral: true });
            }
        });
        this.command("anketdurum", { description: "Son anketin şu anki sonuçları", slash: true }, async (ctx) => {
            const a = this.getState(ctx.roomKey, "anketler");
            if (!a) return ctx.reply("Bu odada açık anket yok.", { ephemeral: true });
            if (a.secenekler) return ctx.reply(this.anketSonucu(this.eskiAnket(a), true));
            const m = await this.getMessage(ctx.roomKey, a.mesaj).catch(() => null);
            if (!m || !m.poll) {
                this.deleteState(ctx.roomKey, "anketler");
                return ctx.reply("Anket bulunamadı (silinmiş olabilir).", { ephemeral: true });
            }
            ctx.reply(this.anketSonucu(m.poll, !m.poll.closed));
        });

        // --- bilgi yarışması
        this.command("bilgi", { description: "Bilgi sorusu sorar", aliases: ["soru"], cooldown: 5, slash: true }, async (ctx) => {
            if (this.bilgiler.has(ctx.roomKey)) return ctx.reply("Önce şu anki soruyu bilin! ⏳", { ephemeral: true });
            const soru = SORULAR[rastgele(SORULAR.length)];
            const siklar = karistir([soru.c[0]].concat(soru.y || []));
            const oda = ctx.roomKey;
            const b = { tur: ++this.turSayac, soru, siklar, dogru: siklar.indexOf(soru.c[0]), kapsam: kapsam(ctx), mesaj: "", deneyenler: [] };
            b.zamanlayici = this.after(BILGI_SURE_MS, () => {
                if (this.bilgiler.get(oda) !== b) return;
                this.bilgiler.delete(oda);
                this.bilgiBitti(b, oda, "⌛ Süre doldu! Doğru cevap: " + soru.c[0]);
            });
            this.bilgiler.set(oda, b);
            const r = await ctx.reply(this.bilgiMesaji(b));
            if (r && r.messageKey) b.mesaj = r.messageKey;
        });
        this.component("bilgi", async (ctx) => {
            const [, tur, sik] = ctx.customId.split(":");
            const b = this.bilgiler.get(ctx.roomKey);
            if (!b || String(b.tur) !== tur) return ctx.reply("Bu soru bitti.", { ephemeral: true });
            if (b.deneyenler.indexOf(ctx.user.userKey) >= 0) return ctx.reply("Bu soruda hakkını kullandın.", { ephemeral: true });
            if (parseInt(sik) !== b.dogru) {
                b.deneyenler.push(ctx.user.userKey);
                return ctx.reply("❌ Yanlış! Bu soruda başka hakkın yok.", { ephemeral: true });
            }
            const v = this.bilgiKazandi(b, ctx.roomKey, ctx.user);
            return ctx.update(this.bilgiMesaji(b, "✅ " + this.mention(ctx.user) + " bildi: " + b.soru.c[0] + " (+1, toplam " + v.puan + ")"));
        });
        this.command("puan", { description: "Bilgi yarışması puanın", slash: true }, (ctx) => {
            const p = (this.getState(kapsam(ctx), "bilgi") || {})[ctx.user.userKey];
            ctx.reply("🏅 " + ctx.user.displayName + ": " + (p ? p.puan : 0) + " puan");
        });
        this.command("liderler", { description: "Bilgi yarışması sıralaması", slash: true }, (ctx) => {
            ctx.reply(this.siralamaMetni(this.getState(kapsam(ctx), "bilgi") || {}, "puan", "🏆 Bilgi yarışması", (v) => v.puan + " puan"));
        });

        // --- seviye
        this.command("seviye", { description: "Mesaj seviyen", usage: "[@kişi]", aliases: ["level", "rank"],
            options: [{ name: "kişi", type: "user", description: "Başkasının seviyesi" }] }, (ctx) => {
            const hedef = ctx.isInteraction ? (ctx.options["kişi"] || ctx.user.userKey) : (ctx.message.mentions[0] || ctx.user.userKey);
            const v = (this.getState(kapsam(ctx), "seviye") || {})[hedef];
            if (!v) return ctx.reply("Henüz XP yok. Sohbet ettikçe kazanılır.", { ephemeral: true });
            const s = seviyeHesapla(v.xp);
            ctx.reply("⭐ " + v.ad + " · Seviye " + s.seviye + "\n" + cubuk(s.artan, s.gereken) + " " + s.artan + "/" + s.gereken + " XP");
        });
        this.command("siralama", { description: "Seviye sıralaması", aliases: ["sıralama", "top"], slash: true }, (ctx) => {
            ctx.reply(this.siralamaMetni(this.getState(kapsam(ctx), "seviye") || {}, "xp", "⭐ Seviye sıralaması", (v) => "Seviye " + seviyeHesapla(v.xp).seviye));
        });
    }

    // ---------------------------------------------------------------- anket
    anketHatasi(soru, secenekler) {
        if (!soru) return "Soru yaz.";
        if (soru.length > 300) return "Soru en çok 300 karakter olabilir.";
        if (secenekler.length < 2) return "En az iki seçenek yaz. Örnek: !anket \"Ne oynayalım?\" \"Okey\" \"Pişti\"";
        if (secenekler.length > 10) return "En fazla 10 seçenek olabilir.";
        if (secenekler.some((s) => s.length > 55)) return "Her seçenek en çok 55 karakter olabilir.";
        const kucuk = secenekler.map((s) => s.toLocaleLowerCase("tr"));
        if (kucuk.some((s, i) => kucuk.indexOf(s) !== i)) return "Seçenekler birbirinden farklı olmalı.";
        return null;
    }
    // 1.0 sürümünün kendi anket kaydı → yerleşik anket biçimi
    eskiAnket(a) {
        const answers = a.secenekler.map((text, i) => ({ id: i + 1, text, count: 0 }));
        Object.keys(a.oylar || {}).forEach((k) => { if (answers[a.oylar[k]]) answers[a.oylar[k]].count++; });
        return { question: a.soru, answers, totalVoters: Object.keys(a.oylar || {}).length };
    }
    anketSonucu(p, araSonuc) {
        const toplam = p.answers.reduce((x, y) => x + y.count, 0);
        const enCok = Math.max.apply(null, p.answers.map((x) => x.count));
        return (araSonuc ? "📊 Ara sonuç: " : "📊 Anket bitti: ") + p.question + "\n" + p.answers.map((x) => {
            const yuzde = toplam ? Math.round((x.count / toplam) * 100) : 0;
            return (x.count === enCok && toplam ? "👑 " : "   ") + x.text + " — " + cubuk(x.count, toplam || 1) + " %" + yuzde + " (" + x.count + ")";
        }).join("\n") + "\n" + (p.totalVoters || 0) + " kişi oy verdi";
    }

    // ---------------------------------------------------------------- bilgi yarışması
    /** Soru mesajı; sonuc verilirse düğmeler kapanır ve doğru şık yeşil görünür. */
    bilgiMesaji(b, sonuc) {
        const dugmeler = b.siklar.map((s, i) => {
            const d = new ButtonBuilder().setCustomId("bilgi:" + b.tur + ":" + i).setLabel(HARFLER[i] + ") " + s);
            if (!sonuc) return d.setStyle(ButtonStyle.Primary);
            return d.setStyle(i === b.dogru ? ButtonStyle.Success : ButtonStyle.Secondary).setDisabled(true);
        });
        return {
            content: "❓ " + b.soru.s + (sonuc ? "\n" + sonuc : " (" + BILGI_SURE_MS / 1000 + " sn; şıkka dokun ya da cevabı yaz)"),
            components: [new ActionRowBuilder().addComponents(dugmeler)],
        };
    }
    bilgiKazandi(b, oda, user) {
        this.bilgiler.delete(oda);
        this.cancel(b.zamanlayici);
        const tablo = this.getState(b.kapsam, "bilgi") || {};
        const v = tablo[user.userKey] || { ad: user.displayName, puan: 0 };
        v.puan++; v.ad = user.displayName;
        tablo[user.userKey] = v;
        this.setState(b.kapsam, tablo, false, "bilgi");
        return v;
    }
    /** Soru mesajını son hâline getirir; mesaj bilinmiyorsa sonucu yeni mesajla yazar. */
    bilgiBitti(b, oda, sonuc) {
        if (b.mesaj) {
            this.editMessage(b.mesaj, this.bilgiMesaji(b, sonuc), oda).catch(() => this.sendMessage(sonuc, oda));
        } else {
            this.sendMessage(sonuc, oda);
        }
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

        // bilgi yarışması: cevabı yazmak da olur (düğmeyle yanlış deneyen yazarak tekrar deneyemez)
        const b = this.bilgiler.get(roomKey);
        if (b && b.deneyenler.indexOf(user.userKey) < 0 && b.soru.c.some((c) => sade(text) === sade(c))) {
            const v = this.bilgiKazandi(b, roomKey, user);
            const sonuc = "✅ " + this.mention(user) + " bildi: " + b.soru.c[0] + " (+1, toplam " + v.puan + ")";
            if (b.mesaj) this.editMessage(b.mesaj, this.bilgiMesaji(b, sonuc), roomKey).catch(() => { });
            msg.reply("✅ Doğru! " + this.mention(user) + " +1 puan (toplam " + v.puan + ")");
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
        if (sonra > once) msg.reply("🎉 " + this.mention(user) + " seviye atladı: " + sonra + "!");
    }

    onCommand() { } // başka botların "!" komutlarına karışma
}

globalThis.bot_instance = new Eglence();
