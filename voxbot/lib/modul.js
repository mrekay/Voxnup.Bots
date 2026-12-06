/*
 * VoxBot modül tabanı.
 * Açık kaynak botların sınıfları (Kapıcı, Bekçi, ...) VoxBot yerine bundan türer; kodları neredeyse aynı kalır:
 *  - this.command / component / modal / contextMenu kayıtları VoxBot'a gider, ama önce modülün o kanalda
 *    açık olup olmadığına bakılır (kapalıysa "Bu modül bu kanalda kapalı" yanıtı).
 *  - this.getState / setState ... dosya adları modül adıyla öneklenir (kapici-kanallar.json gibi);
 *    iki modülün "kanallar" dosyası çakışmaz.
 *  - Diğer bütün VoxBot yöntemleri (sendMessage, fetch, every, hasPerm, ...) olduğu gibi VoxBot'a aktarılır.
 */

const KAPALI_METNI = "Bu modül bu kanalda kapalı. /voxbot panel ile açabilirsin.";

class Modul {
    /**
     * @param {VoxBot} bot   tek VoxBot örneği
     * @param {string} id    modül kimliği (kapici, bekci, deprem, hatirlatici, eglence, piyasa)
     */
    constructor(bot, id) {
        this.bot = bot;
        this.id = id;
        aktar(this, bot);
    }

    /** Bu modül bu kanalda açık mı? Kanal dışı (DM, grup) her zaman açık. */
    acik(channelKey) { return this.bot.modulAcik(channelKey, this.id); }

    // ------------------------------------------------------------ kayıtlar (kanal kapısıyla)
    command(name, options, handler) {
        if (typeof options === "function") { handler = options; options = {}; }
        options = Object.assign({}, options || {});
        this.bot.komutSahibi(name, options, this.id);
        // Bekleme süresi SDK'ya verilmez, kanal kapısından sonra burada sayılır: kapalı modülün komutu
        // "biraz bekle" demesin, bekleme hakkını da harcamasın.
        const bekleme = Number(options.cooldown) || 0;
        delete options.cooldown;
        const sonKullanim = new Map(); // userKey -> bitiş zamanı
        this.bot.command(name, options, (ctx) => {
            if (!ctx.isInteraction && ctx.user && ctx.user.isBot) return; // bot hesaplarının komutlarına karışma
            if (!this.acik(ctx.channelKey)) {
                // "!zar" gibi önekli yazılara sessiz kal (başka botlar da "!" kullanır); / ve /voxbot: biçimine söyle.
                const yazi = ctx.message && ctx.message.text ? String(ctx.message.text) : "";
                if (ctx.isInteraction || yazi.charAt(0) === "/") return ctx.reply(KAPALI_METNI, { ephemeral: true });
                return;
            }
            if (bekleme > 0 && ctx.user) {
                const simdi = Date.now();
                const bitis = sonKullanim.get(ctx.user.userKey) || 0;
                if (bitis > simdi) return ctx.reply("⏳ Biraz bekle: " + Math.ceil((bitis - simdi) / 1000) + " sn.", { ephemeral: true });
                if (sonKullanim.size > 5000) sonKullanim.clear();
                sonKullanim.set(ctx.user.userKey, simdi + bekleme * 1000);
            }
            return handler.call(this, ctx);
        });
        return this;
    }

    component(match, handler) {
        this.bot.component(match, (ctx) => {
            if (!this.acik(ctx.channelKey)) return ctx.reply(KAPALI_METNI, { ephemeral: true });
            return handler.call(this, ctx);
        });
        return this;
    }

    modal(match, handler) {
        this.bot.modal(match, (ctx) => {
            if (!this.acik(ctx.channelKey)) return ctx.reply(KAPALI_METNI, { ephemeral: true });
            return handler.call(this, ctx);
        });
        return this;
    }

    contextMenu(type, name, options, handler) {
        if (typeof options === "function") { handler = options; options = {}; }
        this.bot.contextMenu(type, name, options, (ctx) => {
            if (!this.acik(ctx.channelKey)) return ctx.reply(KAPALI_METNI, { ephemeral: true });
            return handler.call(this, ctx);
        });
        return this;
    }

    // ------------------------------------------------------------ modüle ayrılmış kalıcı hafıza
    dosya(fileName) { return this.id + "-" + (fileName || "general"); }
    getState(key, fileName) { return this.bot.getState(key, this.dosya(fileName)); }
    setState(key, value, persistent, fileName) { return this.bot.setState(key, value, persistent, this.dosya(fileName)); }
    deleteState(key, fileName) { return this.bot.deleteState(key, this.dosya(fileName)); }
    stateKeys(fileName) { return this.bot.stateKeys(this.dosya(fileName)); }
    clearStateFile(fileName) { return this.bot.clearStateFile(this.dosya(fileName)); }
}

/**
 * SDK'daki VoxBot sınıfının yöntem ve özelliklerini modüle aktarır (VoxBot'un kendi eklediği panel gibi
 * yöntemler aktarılmaz). Modülün (ya da Modul'ün) kendi tanımladığı adlar, olay işleyicileri (onXxx) ve kurucu atlanır.
 */
function aktar(modul, bot) {
    const gorulen = {};
    for (let p = VoxBot.prototype; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) {
        for (const ad of Object.getOwnPropertyNames(p)) {
            if (gorulen[ad] || ad === "constructor" || /^on[A-Z]/.test(ad) || ad.indexOf("__") === 0) continue;
            gorulen[ad] = true;
            if (ad in modul) continue;
            const d = Object.getOwnPropertyDescriptor(p, ad);
            if (d.get || d.set) {
                Object.defineProperty(modul, ad, { get: () => bot[ad], configurable: true });
            } else if (typeof d.value === "function") {
                Object.defineProperty(modul, ad, { value: function () { return bot[ad].apply(bot, arguments); }, configurable: true, writable: true });
            }
        }
    }
}

module.exports = { Modul, KAPALI_METNI };
