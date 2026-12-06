/// <reference path="../../voxbot.d.ts" />
/*
 * VoxBot · Karşılama modülü (Kapıcı botundan, MIT)
 * Kanala katılan yeni üyeyi seçtiğin odada karşılar, istersen özelden kuralları gönderir.
 * Ayarlar: /kapici kur · /kapici panel (Kanalı Yönet). Yazarak: /voxbot:kapici kur
 */

const { Modul } = require("../lib/modul");

const VARSAYILAN_MESAJ = "👋 Hoş geldin {etiket}! Kendini tanıtmayı unutma, iyi sohbetler.";
const TEKRAR_SURESI_MS = 10 * 60 * 1000; // aynı kişi 10 dk içinde çıkıp girerse tekrar karşılama
const YETKI = "manage_channel";

class Kapici extends Modul {
    constructor(bot) {
        super(bot, "kapici");
        this.sonKarsilama = new Map(); // channelKey|userKey -> zaman

        // Tek dosyalı Kapıcı'daki düz yazılı komutlar (/kapici:kur, :ac, :kapat ...) VoxBot'ta yok: "ac", "kapat",
        // "durum" Bekçi'yle çakışırdı. Hepsi /kapici altında: /kapici kur · yazarak /voxbot:kapici kur
        // --- / menüsü: tek komut, alt komutlar. Yalnız "Kanalı Yönet" yetkisi olanlar görür; yanıtlar yalnız kullanana.
        this.command("kapici", {
            description: "Karşılama: yeni üye karşılama ayarları",
            usage: "<kur|panel|mesaj|dm|ac|kapat|onizle> [metin]",
            ephemeral: true,
            perm: YETKI,
            options: [
                { name: "kur", type: "subcommand", description: "Karşılamayı bu odada açar ve ayar panelini gösterir", options: [
                    { name: "mesaj", type: "string", description: "Karşılama mesajı ({etiket}, {ad})", max_length: 1000 },
                ] },
                { name: "panel", type: "subcommand", description: "Ayar paneli: aç/kapat, metinleri düzenle, önizle" },
                { name: "mesaj", type: "subcommand", description: "Karşılama mesajını değiştirir", options: [
                    { name: "metin", type: "string", description: "{etiket} ve {ad} kullanılabilir", required: true, max_length: 1000 },
                ] },
                { name: "dm", type: "subcommand", description: "Yeni üyeye özelden gidecek mesaj", options: [
                    { name: "metin", type: "string", description: "Boş bırakırsan özel mesaj kapanır", max_length: 1000 },
                ] },
                { name: "ac", type: "subcommand", description: "Karşılamayı açar" },
                { name: "kapat", type: "subcommand", description: "Karşılamayı durdurur" },
                { name: "onizle", type: "subcommand", description: "Mesajı sana göre gösterir" },
            ],
        }, (ctx) => {
            const alt = ctx.isInteraction ? ctx.subcommand : String(ctx.args[0] || "").toLowerCase();
            const o = ctx.options || {};
            const metin = ctx.isInteraction ? String(o.metin || o.mesaj || "") : ctx.args.slice(1).join(" ");
            if (alt === "kur") return this.kur(ctx, metin);
            if (alt === "mesaj") return metin ? this.mesaj(ctx, metin) : ctx.reply("Mesaj metnini yaz.");
            if (alt === "dm") return this.dm(ctx, metin.trim().toLowerCase() === "kapat" ? "" : metin);
            if (alt === "ac" || alt === "kapat") return this.acKapat(ctx, alt === "ac");
            if (alt === "onizle") return this.onizle(ctx);
            return this.durum(ctx);
        });

        // --- panel düğmeleri ve metin formu
        this.component("kapici", async (ctx) => {
            if (!ctx.channelKey) return ctx.reply("Bu panel yalnız kanal odasında çalışır.", { ephemeral: true });
            if (!(await this.yetkili(ctx))) return ctx.reply("⛔ Bu ayar için \"Kanalı Yönet\" yetkisi gerekiyor.", { ephemeral: true });
            const islem = ctx.customId.split(":")[1];
            const ayar = this.ayar(ctx.channelKey);
            if (islem === "onizle") return ctx.reply(this.onizleMetni(ayar, ctx.user), { ephemeral: true });
            if (islem === "duzenle") return ctx.showModal(this.form(ayar));
            if (!ayar && islem !== "oda") return ctx.update(this.panel(null, ctx.roomKey));
            const yeni = ayar || { mesaj: VARSAYILAN_MESAJ, dm: "", aktif: true };
            if (islem === "ac") yeni.aktif = true;
            else if (islem === "kapat") yeni.aktif = false;
            else if (islem === "oda") { yeni.oda = ctx.roomKey; yeni.aktif = true; }
            this.kaydet(ctx.channelKey, yeni);
            return ctx.update(this.panel(yeni, ctx.roomKey));
        });

        this.modal("kapici:form", async (ctx) => {
            if (!ctx.channelKey || !(await this.yetkili(ctx))) return ctx.reply("⛔ Bu ayar için \"Kanalı Yönet\" yetkisi gerekiyor.", { ephemeral: true });
            const ayar = this.ayar(ctx.channelKey) || { oda: ctx.roomKey, aktif: true };
            ayar.mesaj = String(ctx.field("mesaj") || "").trim().slice(0, 1000) || VARSAYILAN_MESAJ;
            ayar.dm = String(ctx.field("dm") || "").trim().slice(0, 2000);
            this.kaydet(ctx.channelKey, ayar);
            // Form panelden açıldıysa paneli yerinde günceller.
            if (ctx.messageKey) return ctx.update(this.panel(ayar, ctx.roomKey));
            return ctx.reply("✅ Kaydedildi.", { ephemeral: true });
        });
    }

    // ---------------------------------------------------------------- işlemler (yazılı ve / komutu ortak)
    kanalGerekli(ctx) {
        if (ctx.channelKey) return true;
        ctx.reply("Bu komut yalnız bir kanal odasında çalışır.");
        return false;
    }
    async yetkili(ctx) { return this.isOwner(ctx.user) || this.hasPerm(ctx, YETKI); }

    kur(ctx, mesaj) {
        if (!this.kanalGerekli(ctx)) return;
        const ayar = this.ayar(ctx.channelKey) || { mesaj: VARSAYILAN_MESAJ, dm: "" };
        ayar.oda = ctx.roomKey;
        ayar.aktif = true;
        if (mesaj && mesaj.trim()) ayar.mesaj = mesaj.trim().slice(0, 1000);
        this.kaydet(ctx.channelKey, ayar);
        const p = this.panel(ayar, ctx.roomKey);
        p.content = "✅ Karşılama bu odada açıldı.\n" + p.content;
        return ctx.reply(p);
    }
    mesaj(ctx, metin) {
        if (!this.kanalGerekli(ctx)) return;
        const ayar = this.ayar(ctx.channelKey);
        if (!ayar) return ctx.reply("Önce /kapici kur ile karşılama odasını seç.");
        ayar.mesaj = metin.trim().slice(0, 1000);
        this.kaydet(ctx.channelKey, ayar);
        return ctx.reply("✅ Karşılama mesajı güncellendi.\nÖnizleme: " + this.doldur(ayar.mesaj, ctx.user));
    }
    dm(ctx, metin) {
        if (!this.kanalGerekli(ctx)) return;
        const ayar = this.ayar(ctx.channelKey);
        if (!ayar) return ctx.reply("Önce /kapici kur ile karşılama odasını seç.");
        ayar.dm = (metin || "").trim().slice(0, 2000);
        this.kaydet(ctx.channelKey, ayar);
        return ctx.reply(ayar.dm ? "✅ Yeni üyelere özelden bu mesaj gidecek." : "✅ Özel mesaj kapatıldı.");
    }
    acKapat(ctx, ac) {
        if (!this.kanalGerekli(ctx)) return;
        const ayar = this.ayar(ctx.channelKey);
        if (!ayar) return ctx.reply(ac ? "Önce /kapici kur" : "Bu kanalda karşılama zaten kurulu değil.");
        ayar.aktif = ac;
        this.kaydet(ctx.channelKey, ayar);
        return ctx.reply(ac ? "▶️ Karşılama açıldı." : "⏸️ Karşılama durduruldu. Tekrar açmak için /kapici ac");
    }
    onizle(ctx) {
        if (!this.kanalGerekli(ctx)) return;
        return ctx.reply(this.onizleMetni(this.ayar(ctx.channelKey), ctx.user));
    }
    durum(ctx) {
        if (!this.kanalGerekli(ctx)) return;
        return ctx.reply(this.panel(this.ayar(ctx.channelKey), ctx.roomKey));
    }

    // ---------------------------------------------------------------- panel ve form
    panel(ayar, roomKey) {
        if (!ayar) {
            return {
                content: "Bu kanalda karşılama kurulu değil. Karşılamanın yazılacağı odada aşağıdaki düğmeye bas.",
                components: [new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId("kapici:oda").setLabel("Bu odada karşıla").setStyle(ButtonStyle.Success).setEmoji("👋"))],
            };
        }
        const buOda = ayar.oda === roomKey;
        const content = "🚪 Kapıcı · karşılama " + (ayar.aktif ? "açık" : "kapalı") +
            "\nOda: " + (buOda ? "bu oda" : "başka bir oda") +
            "\nMesaj: " + ayar.mesaj +
            "\nÖzel mesaj: " + (ayar.dm ? "açık" : "kapalı");
        const satir = new ActionRowBuilder().addComponents(
            ayar.aktif
                ? new ButtonBuilder().setCustomId("kapici:kapat").setLabel("Durdur").setStyle(ButtonStyle.Secondary).setEmoji("⏸️")
                : new ButtonBuilder().setCustomId("kapici:ac").setLabel("Aç").setStyle(ButtonStyle.Success).setEmoji("▶️"),
            new ButtonBuilder().setCustomId("kapici:duzenle").setLabel("Metinleri düzenle").setStyle(ButtonStyle.Primary).setEmoji("✏️"),
            new ButtonBuilder().setCustomId("kapici:onizle").setLabel("Önizle").setStyle(ButtonStyle.Secondary).setEmoji("👀"));
        if (!buOda) satir.addComponents(new ButtonBuilder().setCustomId("kapici:oda").setLabel("Bu odaya taşı").setStyle(ButtonStyle.Secondary));
        return { content, components: [satir] };
    }
    form(ayar) {
        return new ModalBuilder().setCustomId("kapici:form").setTitle("Karşılama metinleri").addComponents(
            new TextInputBuilder().setCustomId("mesaj").setLabel("Karşılama mesajı ({etiket}, {ad})").setStyle(TextInputStyle.Paragraph)
                .setMaxLength(1000).setRequired(true).setValue((ayar && ayar.mesaj) || VARSAYILAN_MESAJ),
            new TextInputBuilder().setCustomId("dm").setLabel("Özel mesaj (boş: gönderilmez)").setStyle(TextInputStyle.Paragraph)
                .setMaxLength(2000).setRequired(false).setValue((ayar && ayar.dm) || "")
                .setPlaceholder("Kurallarımız: 1) Saygılı ol 2) Reklam yapma"));
    }
    onizleMetni(ayar, user) {
        if (!ayar) return "Bu kanalda karşılama kurulu değil.";
        return this.doldur(ayar.mesaj, user) + (ayar.dm ? "\n\nÖzel mesaj:\n" + this.doldur(ayar.dm, user) : "");
    }

    // ---------------------------------------------------------------- kayıt ve karşılama
    ayar(channelKey) { return channelKey ? this.getState(channelKey, "kanallar") : null; }
    kaydet(channelKey, ayar) { this.setState(channelKey, ayar, true, "kanallar"); }

    doldur(metin, user) {
        return metin
            .split("{etiket}").join(user ? this.mention(user) : "yeni üye")
            .split("{ad}").join((user && user.displayName) || "yeni üye");
    }

    onMemberJoined(info) {
        const user = info.user;
        if (!user || user.isBot || this.isSelfMessage(user)) return;
        const ayar = this.ayar(info.channelKey);
        if (!ayar || !ayar.aktif || !ayar.oda) return;

        const anahtar = info.channelKey + "|" + user.userKey;
        const simdi = Date.now();
        if (simdi - (this.sonKarsilama.get(anahtar) || 0) < TEKRAR_SURESI_MS) return;
        this.sonKarsilama.set(anahtar, simdi);
        if (this.sonKarsilama.size > 5000) this.sonKarsilama.clear();

        this.sendMessage(this.doldur(ayar.mesaj, user), ayar.oda);
        if (ayar.dm) this.sendDirectMessage(user.userKey, this.doldur(ayar.dm, user))
            .catch((e) => console.warn("Özel mesaj gönderilemedi: " + e.message));
    }

    onReady() { console.info("Karşılama: kurulu kanal sayısı " + this.stateKeys("kanallar").length); }

    /** VoxBot panelinden açılınca: kurulu değilse karşılamayı paneli açılan odada kurar. Panelde gösterilecek not döner. */
    modulAcildi(ctx) {
        if (!ctx.channelKey) return "";
        const ayar = this.ayar(ctx.channelKey);
        if (ayar && ayar.oda) {
            if (!ayar.aktif) { ayar.aktif = true; this.kaydet(ctx.channelKey, ayar); }
            return "Karşılama açık. Metinleri /kapici panel ile düzenleyebilirsin.";
        }
        this.kaydet(ctx.channelKey, { mesaj: VARSAYILAN_MESAJ, dm: "", oda: ctx.roomKey, aktif: true });
        return "Yeni üyeler bu odada karşılanacak. Metni ve odayı /kapici panel ile değiştirebilirsin.";
    }
}

module.exports = Kapici;
