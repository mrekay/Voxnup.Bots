// Voxnup Bot SDK — Bot Manager ve @voxnup/bot tip tanımları (VS Code otomatik tamamlama için).
// Bot dosyasının başına ekleyin:  /// <reference path="./voxbot.d.ts" />

interface VoxUser {
    /** Kullanıcının benzersiz anahtarı (unique_code). */
    userKey: string;
    id: string;
    nickname: string;
    username: string;
    /** nickname || username || userKey */
    displayName: string;
    photo?: string;
    status?: number;
    activity?: number;
    presence?: { has_activity: number; presence_text: string; elapsed?: number; icon?: string } | null;
    statusText?: { text: string; color: string } | null;
    /** Yalnız ses odası kullanıcı listesinde */
    voice?: { muted: boolean; deafened: boolean; serverMuted: boolean; serverDeafened: boolean };
    /** Bot hesabı mı (olay bu bilgiyi taşıyorsa) */
    isBot?: boolean;
    raw?: any;
}

/** Mesaj embed'i (sunucu temizler: en çok 10 embed, toplam 6000 karakter, 25 alan; görseller https). */
interface VoxEmbed {
    title?: string;
    description?: string;
    url?: string;
    /** 0xRRGGBB */
    color?: number;
    /** ISO 8601 */
    timestamp?: string;
    author?: { name: string; url?: string; icon_url?: string };
    footer?: { text: string; icon_url?: string };
    image?: { url: string };
    thumbnail?: { url: string };
    fields?: Array<{ name: string; value: string; inline?: boolean }>;
}
type VoxEmbedLike = VoxEmbed | { toJSON(): VoxEmbed };
/** Mesaj içeriği: metin ya da { content, embeds, files }. */
type VoxMessageContent = string | { content?: string; embeds?: VoxEmbedLike[]; files?: VoxFileSource | VoxFileSource[]; components?: VoxComponentLike[]; replyTo?: string; allowedMentions?: any; tts?: boolean; poll?: VoxPollInput | PollBuilder };

/**
 * Anket girdisi (Bot API v1; sendMessage / sendDirectMessage). Anket tek başına gider: content, embeds, files,
 * components ve tts ile birlikte verilemez. Soru 1-300, şık 2-10 adet ve 1-55 karakter (Unicode emoji metnin
 * başına eklenir), süre 1 / 4 / 8 / 24 (varsayılan) / 72 / 168 saat.
 */
interface VoxPollInput {
    question: string | { text: string };
    answers: Array<string | { text: string; emoji?: string | { name?: string; id?: string } }>;
    /** Birden çok şık seçilebilsin (varsayılan false). allowMultiselect de olur. */
    multiple?: boolean;
    allowMultiselect?: boolean;
    durationHours?: 1 | 4 | 8 | 24 | 72 | 168;
}
/** Mesajdaki anket. Bot oy veremez; sayımlar okunduğu andakidir. */
interface VoxPoll {
    question: string;
    /** id 1'den başlar (şık sırası). */
    answers: Array<{ id: number; text: string; count: number }>;
    multiple: boolean;
    durationHours: number;
    expiresAt: string | null;
    closedAt: string | null;
    /** Oylama bitti mi (erken bitirildi ya da süresi doldu). */
    closed: boolean;
    totalVoters: number;
}
interface VoxPollVote { messageKey: string; roomKey: string; channelKey: string; userKey: string; answerId: number }
/** Yanıt içeriği: metin ya da { content, embeds, ephemeral } (ephemeral yalnız slash yanıtında). */
type VoxReplyContent = string | { content?: string; embeds?: VoxEmbedLike[]; ephemeral?: boolean };
/** En çok 10 embed. Kanal odasında botun "Bağlantı Yerleştir" izni gerekir. */
interface VoxSendOptions {
    embeds?: VoxEmbedLike[];
    /**
     * Dosya ekleri: en çok 10, her biri 50 MB. Önce REST ile yüklenir; kanal odasında "Dosya Ekle" izni gerekir.
     * Hata Error ile reddeder: err.code (too_many, too_large, empty, not_found, forbidden_path,
     * invalid_source, download_failed, rate_limited, unauthorized...), err.status.
     */
    files?: VoxFileSource | VoxFileSource[];
}

/**
 * Dosya kaynağı: bots/ klasöründeki dosya yolu ('rapor.pdf', 'img/a.png'), https:// adresi (yerel ağ kapalı),
 * data: adresi ('data:image/png;base64,...'), baytlar (Uint8Array, ArrayBuffer, typed array) ya da nesne.
 * Nesnede ad verilmezse kaynaktan alınır; uzantısızsa türden eklenir.
 */
type VoxFileSource = string | Uint8Array | ArrayBuffer | ArrayBufferView | VoxFileObject;
interface VoxFileObject {
    name?: string;
    filename?: string;
    /** Metin (UTF-8; encoding: 'base64' ise base64), data:/http(s) adresi, baytlar ya da bayt sayıları dizisi (0-255). */
    data?: string | Uint8Array | ArrayBuffer | ArrayBufferView | number[];
    encoding?: 'utf8' | 'base64';
    /** discord.js AttachmentBuilder biçimi: { attachment, name } */
    attachment?: VoxFileSource;
    /** bots/ klasöründeki dosya yolu */
    path?: string;
    url?: string;
    /** MIME türü; verilmezse dosya adından */
    contentType?: string;
    content_type?: string;
    type?: string;
}

interface VoxFile { fileId: string; name: string; size: number; contentType: string; url: string; }
interface VoxReaction { emoji: string; emojiKey: string; custom: string | null; count: number; userKeys: string[]; me: boolean; }

// --- bot protokolü (kanallar, üyeler, mesaj geçmişi, moderasyon)
interface VoxChannelRole {
    roleKey: string; name: string; color: string;
    /** Büyük olan üstte; @everyone 0 */
    position: number; isEveryone: boolean; hoist: boolean; perms: string[];
}
interface VoxChannelRoom {
    roomKey: string; name: string; type: 'text' | 'voice' | 'stage'; categoryKey: string; position: number;
    topic: string; slowMode: number; nsfw: boolean; userLimit: number;
    /** Botun bu odadaki izinleri (oda katmanları uygulanmış; view_room, send_messages, attach_files...) */
    perms: string[];
}
interface VoxChannelThread { roomKey: string; parentRoomKey: string; name: string; locked: boolean; messageCount: number; createdAt: string | null; }
interface VoxChannel {
    channelKey: string; name: string; description: string; photo: string; banner: string | null;
    ownerKey: string; isPrivate: boolean; isAgeRestricted: boolean; createdAt: string | null;
    memberCount: number;
    /** Botun katılma zamanı ve kanal takma adı */
    joinedAt: string | null; nickname: string | null;
    afkRoomKey: string | null; afkTimeout: number; welcomeRoomKey: string | null;
    /** Botun kanal yetkileri */
    isOwner: boolean; isAdmin: boolean; rank: number; perms: string[];
    roles: VoxChannelRole[];
    /** Botun rolleri (rol anahtarları) */
    myRoles: string[];
    categories: Array<{ categoryKey: string; name: string; position: number }>;
    /** Yalnız botun görebildiği odalar (konu başlıkları hariç) */
    rooms: VoxChannelRoom[];
    /** Etkin konu başlıkları (görebildiği odalarda) */
    threads: VoxChannelThread[];
    raw: any;
}
interface VoxMember {
    channelKey: string; userKey: string; id: string; nickname: string; username: string;
    channelNickname: string | null; displayName: string; photo: string;
    isBot: boolean; isOwner: boolean; joinedAt: string | null;
    /** Rol anahtarları (üstten alta; @everyone hariç) */
    roles: string[];
    /** Çevrimiçi durum (0 çevrimdışı; görünmez kullanıcı 0 görünür) */
    status: number; statusText: any;
    raw: any;
}
interface VoxMemberPage { channelKey: string; total: number; members: VoxMember[]; /** sonraki sayfa imleci; null ise son sayfa */ next: string | null; }
interface VoxMessagePage {
    roomKey: string; channelKey: string; parentRoomKey: string;
    /** En yeniden eskiye */
    messages: VoxMessage[];
    hasMore: boolean;
    /** false: odayı görüyor ama "Mesaj Geçmişini Oku" izni yok (liste boş) */
    history: boolean;
}
interface VoxBan { userKey: string; nickname: string; username: string; reason: string; moderatorKey: string; createdAt: string | null; }
interface VoxModerationResult { action: 'kick' | 'ban' | 'unban'; channelKey: string; userKey: string; }
interface VoxMemberLeft {
    channelKey: string; userKey: string; user: VoxUser;
    /** 'leave' | 'kick' | 'ban' — yalnız "Denetim Kaydını Görüntüle" izni olana; değilse null */
    kind: 'leave' | 'kick' | 'ban' | null;
    moderatorKey: string | null;
}
interface VoxMemberJoined { channelKey: string; userKey: string; user: VoxUser; joinedAt: string | null; channelNickname: string | null; roles: string[]; }
interface VoxReactionEvent {
    roomKey: string; channelKey: string; messageKey: string; userKey: string; user: VoxUser;
    emoji: string; emojiKey: string; custom: string | null; added: boolean;
}

interface VoxMessage {
    text: string;
    messageKey: string;
    roomKey: string;
    /** Kanal odasıysa kanal anahtarı, değilse '' */
    channelKey: string;
    /** user.username, sunucu sender_username gönderiyorsa dolu gelir */
    user: VoxUser;
    isChannel: boolean;
    isSystem: boolean;
    /** Mesajda etiketlenen kullanıcı anahtarları */
    mentions: string[];
    mentionsMe: boolean;
    mentionsEveryone: boolean;
    isSelf: boolean;
    /** Dosya ekleri (adresler herkese açık CDN bağlantısı) */
    files: VoxFile[];
    /** Yalnız mesaj geçmişinde dolu: embed'ler, tepkiler, zamanlar */
    embeds: VoxEmbed[];
    reactions: VoxReaction[];
    createdAt: string | null;
    editedAt: string | null;
    /** Konu başlığı mesajıysa ebeveyn oda; mesajdan açılmış konu başlığının odası */
    parentRoomKey: string;
    threadRoomKey: string;
    webhookKey: string;
    reply(text: VoxReplyContent, options?: VoxSendOptions): Promise<VoxSendResult | null>;
    delete(): boolean;
    edit(text: VoxMessageContent): Promise<VoxSendResult | null>;
    /** Tepki ekler (Bot API v1) */
    react(emoji: string | VoxEmojiInput): Promise<{ changed: boolean }>;
    /** Anket (yoksa null). Bot API v1'de anketli mesajın text'i boştur. */
    poll: VoxPoll | null;
    /** Anketi erken bitirir (Bot API v1). */
    endPoll(): Promise<{ changed: boolean; poll: VoxPoll | null }>;
    /** Düğme / seçim menüsü satırları */
    components: VoxActionRow[];
    /** Yanıtlanan mesajın anahtarı */
    replyTo: string | null;
    raw: any;
}

interface VoxSendResult { messageKey: string; roomKey: string; }

interface VoxCommandContext {
    command: string;
    /** Boşluğa göre bölünmüş argümanlar ("tırnaklı ifade" tek argüman sayılır) */
    args: string[];
    /** Komuttan sonraki ham metin */
    rawArgs: string;
    user: VoxUser;
    roomKey: string;
    channelKey: string;
    /** Metin komutunda mesaj; slash komutunda null */
    message: VoxMessage | null;
    /**
     * Metin komutunda odaya mesaj gönderir. Slash komutunda interaction yanıtıdır: ilk çağrı
     * yanıt, sonrakiler takip yanıtı; { ephemeral: true } yalnız komutu kullanana görünür.
     */
    reply(text: VoxReplyContent, options?: { ephemeral?: boolean } & VoxSendOptions): Promise<VoxSendResult | VoxInteractionResult | null>;
    /** Slash komutuyla (/ menüsünden) çağrıldıysa true */
    isInteraction?: boolean;
    /** Slash: seçenek değerleri { ad: değer } (user/role/room için anahtar) */
    options?: Record<string, string | number | boolean>;
    /** Slash: çözülmüş seçenek (kullanıcı VoxUser, rol VoxRole, oda VoxRoom) ya da değer */
    get?(name: string): any;
    /** Slash: "Bot düşünüyor…" — yanıt 15 dk içinde reply ile gelmeli */
    defer?(options?: { ephemeral?: boolean }): Promise<VoxInteractionResult | null>;
    /** Slash: ek yanıt (reply ile aynı; ilk yanıttan sonra) */
    followUp?(text: string, options?: { ephemeral?: boolean }): Promise<VoxInteractionResult>;
    /** Slash: komut thread içinde kullanıldıysa true */
    isThread?: boolean;
    interaction?: { id: string; commandId: string; channelScoped: boolean; raw: any };
}

interface VoxInteractionResult { type: "reply" | "followup" | "defer" | "update" | "defer_update" | "modal" | "edit" | "autocomplete"; messageKey: string; message?: VoxMessage | null; }
interface VoxRole { id: string; name: string; color: string; everyone: boolean; }
interface VoxRoom { id: string; name: string; type: number; }

/** Slash komutu seçeneği. Zorunlu seçenekler isteğe bağlılardan önce gelir; en çok 25. */
interface VoxSlashOption {
    /** Küçük harf (Türkçe dahil), rakam, _ ve -; en çok 32 */
    name: string;
    description?: string;
    type?: "string" | "integer" | "number" | "boolean" | "user" | "role" | "room" | "mentionable" | "attachment"; // mentionable: üye ya da rol; attachment: dosya (Bot API v1)
    required?: boolean;
    /** string/integer/number için seçim listesi (en çok 25) */
    choices?: Array<{ name: string; value: string | number }>;
    min?: number;
    max?: number;
    min_length?: number;
    max_length?: number;
}

interface VoxSlashCommand {
    name: string;
    description: string;
    options?: VoxSlashOption[];
    /** Komut yalnız bu izne sahip olanlara görünür (ör. 'manage_messages') */
    required_perm?: string;
}

interface VoxCommandOptions {
    description?: string;
    /** Yardım listesinde gösterilir, ör. "<şehir>" */
    usage?: string;
    aliases?: string[];
    /** Kullanıcı başına bekleme süresi (saniye) */
    cooldown?: number;
    /** Yalnız <bot>.json'daki "owners" listesindeki kullanıcılar */
    ownerOnly?: boolean;
    /** Bundan az argüman gelirse kullanım mesajı döner */
    minArgs?: number;
    /**
     * Gereken oda yetkisi (ör. 'manage_messages'). Oda sahibi ve bot sahipleri muaf; yoksa
     * "⛔ Bu komutu kullanma yetkin yok." yanıtı verilir. Sunucuya getMemberPerms ile sorulur.
     */
    perm?: VoxPerm;
    /** false dönerse komut reddedilir */
    allow?: (ctx: VoxCommandContext) => boolean;
    /** Yardım listesinde gösterme */
    hidden?: boolean;
    /** true: bağlanınca slash komutu olarak da kaydedilir (/ menüsünde görünür) */
    slash?: boolean;
    /** Slash seçenekleri (verilirse slash: true sayılır) */
    options?: VoxSlashOption[];
    /** Slash: yanıtlar varsayılan olarak yalnız komutu kullanana görünür */
    ephemeral?: boolean;
    /** Slash: komut yalnız bu izne sahip olanlara görünür (sunucuda denetlenir) */
    requiredPerm?: string;
}

/** Bilinen oda yetkileri; sunucu başka adlar da döndürebilir. */
type VoxPerm = "manage_messages" | (string & {});

interface VoxMemberPerms {
    /** Oda/kanal sahibi (tüm yetkilere sahip sayılır) */
    isOwner: boolean;
    isAdmin: boolean;
    isMember: boolean;
    perms: string[];
    rank: number;
    roomKey: string;
    channelKey: string;
}

interface VoxFetchOptions {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";
    headers?: Record<string, string>;
    /** Nesne verilirse JSON olarak gönderilir */
    body?: string | object;
    auth?: { username: string; password: string };
}

interface VoxFetchResponse {
    ok: boolean;
    status: number;
    statusText: string;
    headers: Record<string, string>;
    text: string;
    /** Yanıt JSON ise ayrıştırılmış hali, değilse null */
    json: any;
    /** Ağ hatası, zaman aşımı, boyut sınırı vb. (bu durumda ok=false, status=0) */
    error: string | null;
}

/** setAvatar / removeAvatar sonucu: yeni (sürüm damgalı) avatar adresi. */
interface VoxAvatarResult { photo: string; }
/** setAvatar / removeAvatar hatası. code: rate_limited | invalid_image | too_large | too_small | not_found | forbidden_path | download_failed | unauthorized | network ... */
interface VoxAvatarError extends Error { code: string; status: number; /** rate_limited ise kaç saniye sonra */ retryAfter: number; }
/** Ses gönderme (bot.voice). Bot sahibinin makinesinden VoxMan'a sıradan bir katılımcı gibi bağlanır. */
interface VoxVoiceState {
    roomKey: string | null;
    /** Odanın kanalı (bilinmiyorsa null) */
    channelKey: string | null;
    /** VoxMan bağlantısı hazır */
    connected: boolean;
    joining: boolean;
    /** Odada konuşma izni var (sahne odasında: konuşmacı) */
    canSpeak: boolean;
    playing: boolean;
    paused: boolean;
    source: string | null;
    /** 0..2 */
    volume: number;
}

/** Bir ses oturumu: bot kanal başına bir sesli odada bulunabilir (this.voice.for(kanal)). */
interface VoxVoiceSession {
    /**
     * Sesli odaya katılır (kullanıcılarla aynı yetki: Bağlan, oda limiti, zaman aşımı).
     * Yalnız kanalın sesli/sahne odaları. Aynı kanalda başka odadaysa oraya taşınır; başka
     * kanallardaki odalar sürer (sunucu tek oda destekliyorsa öncekinden çıkar).
     * Reddedilirse (yetki yok, oda dolu, VoxMan'a ulaşılamadı) Promise reddedilir.
     */
    join(roomKey: string, timeoutMs?: number): Promise<{ roomKey: string; canSpeak: boolean; channelKey: string | null }>;
    /** Odadan çıkar; çalan ses durur. this.voice.leave() botun bütün odalarından çıkar. */
    leave(): boolean;
    /**
     * Çalar. source: http(s) adresi (internet radyosu gibi bitmeyen akışlar dahil) ya da bots/ klasörü
     * altındaki dosya ("muzik/sarki.mp3"). MP3, Ogg Vorbis ve WAV hazır; diğer biçimler (AAC, M4A, Opus,
     * FLAC, HLS) ffmpeg kuruluysa. Yeni play öncekini durdurur. Promise çalma başlayınca çözülür;
     * bitince onVoiceEnd gelir. Kaynak açılamazsa reddedilir.
     */
    play(source: string, options?: { volume?: number; loop?: boolean; timeoutMs?: number }): Promise<{ source: string }>;
    stop(): boolean;
    pause(): boolean;
    resume(): boolean;
    /** 0..2 (1 = olduğu gibi); çalarken de uygulanır. Uygulanan değeri döner. */
    setVolume(value: number): number;
    readonly state: VoxVoiceState;
    readonly connected: boolean;
    readonly roomKey: string | null;
    readonly playing: boolean;
    readonly channelKey: string | null;
}

/** this.voice: son katılınan oda (tek odalı botlar için aynı API) ve kanal başına oturumlar. */
interface VoxVoice extends VoxVoiceSession {
    /** Kanalın ses oturumu: this.voice.for('kanal').join('oda'), .play(...), .leave() */
    for(channelKey: string): VoxVoiceSession;
    /** Botun bulunduğu bütün ses odaları (katılım sırasıyla). */
    readonly sessions: VoxVoiceState[];
}

// ------------------------------------------------------------------ Bot API v1
/** v1 hatası (ops.md §3). code ör. 'missing_permission', 'hierarchy', 'not_found', 'rate_limited', 'not_supported'. */
declare class VoxApiError extends Error {
    name: 'VoxApiError';
    code: string;
    /** Bekleme önerisi (ms); yoksa null. rate_limited / slow_mode / unavailable'da SDK zaten en çok 3 kez dener. */
    retryAfterMs: number | null;
    retry_after_ms: number | null;
    details: Record<string, any> | null;
    /** İşlem adı (ör. 'member.role_add') */
    op: string | null;
}
interface VoxApiInfo {
    /** 1: Bot API v1, 0: eski protokol */
    protocol: 0 | 1;
    sessionId: string | null;
    botApiMinor: number | null;
    /** Geliştirici kaydı (developer.voxnup.com) ve onaylı Bot Market ilanı; kayıt yoksa null. */
    application: { id: string; ownerKey: string; marketSlug: string | null } | null;
    intents: string[];
    capabilities: { ops: string[]; events: string[]; features: string[] } | null;
    limits: Record<string, any> | null;
}
type VoxButtonStyle = 'primary' | 'secondary' | 'success' | 'danger' | 'link';
interface VoxEmojiInput { name?: string; id?: string; }
interface VoxButton { type: 'button'; style: VoxButtonStyle; label?: string; custom_id?: string; url?: string; emoji?: VoxEmojiInput; disabled?: boolean; }
interface VoxSelectOption { label: string; value: string; description?: string; emoji?: VoxEmojiInput; default?: boolean; }
interface VoxStringSelect { type: 'string_select'; custom_id: string; placeholder?: string; min_values?: number; max_values?: number; disabled?: boolean; options: VoxSelectOption[]; }
interface VoxTextInput { type: 'text_input'; custom_id: string; label: string; style: 'short' | 'paragraph'; min_length?: number; max_length?: number; required?: boolean; value?: string; placeholder?: string; }
interface VoxActionRow<T = VoxButton | VoxStringSelect> { type: 'action_row'; components: T[]; }
/** Bileşen: satır, tek bileşen (satıra kendiliğinden konur) ya da kurucu (toJSON). En çok 5 satır, satırda 5 düğme ya da 1 menü. */
type VoxComponentLike = VoxActionRow | VoxButton | VoxStringSelect | { toJSON(): VoxActionRow | VoxButton | VoxStringSelect };
interface VoxModal { custom_id: string; title: string; components: Array<VoxActionRow<VoxTextInput> | VoxTextInput | { toJSON(): any }>; }
type VoxModalLike = VoxModal | { toJSON(): VoxModal };

declare const ButtonStyle: { Primary: 'primary'; Secondary: 'secondary'; Success: 'success'; Danger: 'danger'; Link: 'link' };
declare const TextInputStyle: { Short: 'short'; Paragraph: 'paragraph' };
declare const ComponentType: {
    ActionRow: 'action_row'; Button: 'button'; StringSelect: 'string_select'; TextInput: 'text_input';
    UserSelect: 'user_select'; RoleSelect: 'role_select'; RoomSelect: 'room_select'; MentionableSelect: 'mentionable_select';
};
/** Varlık seçim menüsü: seçenekleri istemci sunucudan alır (kullanıcı / rol / oda / üye + rol). Satırda tek başına durur. */
interface VoxEntitySelect {
    type: 'user_select' | 'role_select' | 'room_select' | 'mentionable_select';
    custom_id: string; placeholder?: string; min_values?: number; max_values?: number; disabled?: boolean;
    default_values?: Array<{ id: string; type: 'user' | 'role' | 'room' }>;
    /** Yalnız room_select: 'text', 'voice', 'stage'... */
    room_types?: string[];
}
declare class EntitySelectMenuBuilderBase {
    data: VoxEntitySelect;
    setCustomId(id: string): this; setPlaceholder(text: string): this; setMinValues(n: number): this; setMaxValues(n: number): this; setDisabled(disabled?: boolean): this;
    setDefaultValues(list: Array<{ id: string; type: 'user' | 'role' | 'room' }>): this;
    toJSON(): VoxEntitySelect;
}
declare class UserSelectMenuBuilder extends EntitySelectMenuBuilderBase { constructor(data?: Partial<VoxEntitySelect>); addDefaultUsers(...ids: Array<string | string[]>): this; }
declare class RoleSelectMenuBuilder extends EntitySelectMenuBuilderBase { constructor(data?: Partial<VoxEntitySelect>); addDefaultRoles(...ids: Array<string | string[]>): this; }
declare class RoomSelectMenuBuilder extends EntitySelectMenuBuilderBase { constructor(data?: Partial<VoxEntitySelect>); addDefaultRooms(...ids: Array<string | string[]>): this; setRoomTypes(...types: Array<string | string[]>): this; }
declare class MentionableSelectMenuBuilder extends EntitySelectMenuBuilderBase {
    constructor(data?: Partial<VoxEntitySelect>); addDefaultUsers(...ids: Array<string | string[]>): this; addDefaultRoles(...ids: Array<string | string[]>): this;
}
declare class ButtonBuilder {
    constructor(data?: Partial<VoxButton>);
    data: VoxButton;
    setCustomId(id: string): this; setLabel(label: string): this; setStyle(style: VoxButtonStyle): this;
    setEmoji(emoji: string | VoxEmojiInput): this; setURL(url: string): this; setUrl(url: string): this; setDisabled(disabled?: boolean): this;
    toJSON(): VoxButton;
}
declare class StringSelectMenuBuilder {
    constructor(data?: Partial<VoxStringSelect>);
    data: VoxStringSelect;
    setCustomId(id: string): this; setPlaceholder(text: string): this; setMinValues(n: number): this; setMaxValues(n: number): this; setDisabled(disabled?: boolean): this;
    addOptions(...options: Array<VoxSelectOption | VoxSelectOption[]>): this; setOptions(...options: Array<VoxSelectOption | VoxSelectOption[]>): this;
    toJSON(): VoxStringSelect;
}
declare class TextInputBuilder {
    constructor(data?: Partial<VoxTextInput>);
    data: VoxTextInput;
    setCustomId(id: string): this; setLabel(label: string): this; setStyle(style: 'short' | 'paragraph'): this;
    setMinLength(n: number): this; setMaxLength(n: number): this; setRequired(required?: boolean): this; setValue(v: string): this; setPlaceholder(t: string): this;
    toJSON(): VoxTextInput;
}
declare class ActionRowBuilder {
    constructor(data?: { components?: any[] });
    components: any[];
    addComponents(...components: any[]): this; setComponents(...components: any[]): this;
    toJSON(): VoxActionRow<any>;
}
declare class PollBuilder {
    constructor(data?: Partial<VoxPollInput>);
    setQuestion(question: string): this;
    addAnswers(...answers: Array<string | { text: string; emoji?: string } | Array<string | { text: string; emoji?: string }>>): this;
    setAnswers(...answers: Array<string | { text: string; emoji?: string } | Array<string | { text: string; emoji?: string }>>): this;
    setMultiple(multiple?: boolean): this;
    setAllowMultiselect(multiple?: boolean): this;
    /** Saat: 1, 4, 8, 24, 72 ya da 168. */
    setDuration(hours: number): this;
    setDurationHours(hours: number): this;
    toJSON(): { question: string; answers: Array<{ text: string }>; multiple?: boolean; duration_hours?: number };
}
declare class ModalBuilder {
    constructor(data?: Partial<VoxModal>);
    setCustomId(id: string): this; setTitle(title: string): this;
    /** Satırlar ya da doğrudan metin alanları (her biri kendi satırına) */
    addComponents(...components: any[]): this; setComponents(...components: any[]): this;
    toJSON(): VoxModal;
}

/** Düğme, menü, form ve otomatik tamamlama etkileşimi (Bot API v1). */
interface VoxInteractionContext extends VoxCommandContext {
    type: 'command' | 'component' | 'modal_submit' | 'autocomplete';
    isCommand: boolean; isComponent: boolean; isModalSubmit: boolean; isAutocomplete: boolean;
    /** 'chat' (slash), 'user' / 'message' (bağlam menüsü) */
    commandType: 'chat' | 'user' | 'message' | null;
    subcommand: string | null;
    subcommandGroup: string | null;
    /** Düğme / menü / form custom_id */
    customId: string | null;
    /** Seçim menüsünde seçilenler (varlık menülerinde kimlikler) */
    values: string[];
    /** Varlık menüsünde seçilen kullanıcılar / üyeler / roller / odalar */
    selectedUsers: VoxUser[]; selectedMembers: any[]; selectedRoles: any[]; selectedRooms: any[];
    component: { customId: string; type: string; values: string[]; messageKey: string } | null;
    messageKey: string | null;
    /** Form alanları { custom_id: metin } */
    fields: Record<string, string>;
    field(id: string): string | null;
    /** Otomatik tamamlamada yazılan seçenek */
    focused: { name: string; value: string | number; type: string } | null;
    /** Bağlam menüsü hedefi */
    targetId: string | null;
    targetUser: VoxUser | null;
    targetMember: VoxMember | null;
    targetMessage: VoxMessage | null;
    locale: string;
    readonly acked: boolean; readonly deferred: boolean; readonly replied: boolean;
    reply(content: VoxReplyContent | VoxRichContent, options?: { ephemeral?: boolean } & VoxSendOptions): Promise<VoxInteractionResult | null>;
    followUp(content: VoxReplyContent | VoxRichContent, options?: { ephemeral?: boolean } & VoxSendOptions): Promise<VoxInteractionResult>;
    defer(options?: { ephemeral?: boolean }): Promise<VoxInteractionResult | null>;
    /** Bileşenin mesajını yerinde düzenler (yalnız verilen alanlar) */
    update(content: VoxReplyContent | VoxRichContent): Promise<VoxInteractionResult | null>;
    /** Düğmenin yükleniyor göstergesini kapatır; mesaj değişmez */
    deferUpdate(): Promise<VoxInteractionResult | null>;
    /** Form açar (yalnız ilk yanıt; form gönderimine yanıt olamaz) */
    showModal(modal: VoxModalLike): Promise<VoxInteractionResult | null>;
    editReply(content: VoxReplyContent | VoxRichContent, options?: { messageKey?: string }): Promise<VoxInteractionResult | null>;
    deleteReply(messageKey?: string): Promise<boolean>;
    /** Otomatik tamamlama önerileri (en çok 25, 3 sn içinde) */
    respond(choices: Array<{ name: string; value: string | number } | string>): Promise<VoxInteractionResult | null>;
}
/** Bileşenli içerik */
type VoxRichContent = { content?: string; embeds?: VoxEmbedLike[]; files?: VoxFileSource[]; components?: VoxComponentLike[]; ephemeral?: boolean; allowedMentions?: any; replyTo?: string };
type VoxComponentMatch = string | RegExp;
interface VoxPermissionOverwrite { type: 'role' | 'member'; id: string; allow?: string[]; deny?: string[]; }
interface VoxRoomInput {
    name?: string; type?: 'text' | 'voice' | 'stage'; categoryKey?: string | null; topic?: string | null;
    slowModeSeconds?: 0 | 5 | 10 | 30 | 60 | 300 | 600 | 1800 | 3600; nsfw?: boolean; userLimit?: number; bitrate?: 64000 | 80000 | 96000;
    permissionOverwrites?: VoxPermissionOverwrite[]; reason?: string;
}
interface VoxRoleInput { name?: string; color?: number | string; hoist?: boolean; mentionable?: boolean; permissions?: string[]; reason?: string; }
interface VoxRoleInfo { roleKey: string; id: string; name: string; color: string; colorInt: number; position: number; isEveryone: boolean; hoist: boolean; mentionable: boolean; perms: string[]; raw: any; }
interface VoxThread { roomKey: string; threadKey: string; parentRoomKey: string; channelKey: string; name: string; locked: boolean; archived: boolean; messageCount: number; ownerKey: string; starterMessageKey: string | null; autoArchiveMinutes: number | null; raw: any; }
interface VoxInvite { code: string; url: string; channelKey: string; roomKey: string | null; creatorKey: string | null; uses: number; maxUses: number; maxAgeSeconds: number; expiresAt: string | null; createdAt: string | null; raw: any; }
interface VoxWebhook { webhookKey: string; id: string; channelKey: string; roomKey: string; name: string; avatarUrl: string; creatorKey: string | null; createdAt: string | null; lastUsedAt: string | null; /** token'lı adres; yalnız createWebhook sonucunda */ url: string | null; raw: any; }
interface VoxAuditEntry { type: string; typeCode: number; userKey: string | null; targetUserKey: string | null; reason: string; data: Record<string, any>; createdAt: string | null; raw: any; }

declare class VoxBot {
    name: string;
    version: string;
    description: string;
    /** "!" verilirse "!zar" da komut sayılır. "/botadi:zar" her zaman çalışır. */
    prefix: string | null;
    /** true ise botun kendi mesajları da onMessage'a gelir (varsayılan false). */
    receiveOwnMessages: boolean;

    readonly userKey: string;
    readonly nickname: string;
    isSelfMessage(user: VoxUser): boolean;
    isOwner(user: VoxUser): boolean;

    // Mesajlaşma (hız sınırlı: varsayılan 5 sn'de 5 mesaj, fazlası sıraya alınır)
    /** roomKey bir kullanıcı anahtarıysa özel mesaj (DM) gider. */
    sendMessage(message: VoxMessageContent, roomKey: string, options?: VoxSendOptions): Promise<VoxSendResult | null>;
    sendDirectMessage(userKey: string, message: VoxMessageContent, options?: VoxSendOptions): Promise<VoxSendResult | null>;
    editMessage(messageKey: string, message: VoxMessageContent, roomKey: string): Promise<VoxSendResult | null>;
    /**
     * messageKey: new_message.message_key ya da sendMessage sonucundaki messageKey.
     * Dönüş yalnız isteğin kuyruğa alındığını belirtir; yetki vb. hatalar onServerError'a
     * ({ action: 'msg_delete', message }) düşer.
     */
    deleteMessage(messageKey: string): boolean;
    startTyping(roomKey: string): boolean;
    stopTyping(roomKey: string): boolean;

    // Durum
    /** 0..5 */
    setStatus(status: number): boolean;
    setPresence(text: string, options?: { elapsed?: number; iconUrl?: string }): boolean;
    clearPresence(): boolean;

    // Sorgular
    getRoomUsers(roomKey: string, timeoutMs?: number): Promise<VoxUser[]>;
    getOnlineFriends(timeoutMs?: number): Promise<VoxUser[]>;
    /** Hata mesajı: 'user_offline' | 'not_in_voice_room' | 'missing_permission' | 'timeout' */
    findUserVoiceRoom(userKey: string, timeoutMs?: number): Promise<string>;

    // Ses odası
    /** Ses göndermek için: this.voice.join(roomKey) ve this.voice.play(kaynak). */
    readonly voice: VoxVoice;
    /** v1 adı: this.voice.play ile aynı. */
    playAudio(source: string, options?: { volume?: number; loop?: boolean }): Promise<{ source: string }>;
    /** Sessiz katılım: listede görünür, ses göndermez (ses için voice.join). */
    joinRoom(roomKey: string): boolean;
    leaveRoom(roomKey: string): boolean;

    // Moderasyon (kanal odaları; yetki sunucuda kontrol edilir)
    moveUser(userKey: string, targetRoomKey: string): boolean;
    deafenUser(roomKey: string, userKey: string, on?: boolean): boolean;
    kickFromRoom(roomKey: string, userKey: string, userJid?: string): boolean;
    /** Süreli susturma; seconds 60..604800 aralığına sıkıştırılır. Hatalar onServerError'a ({ action: 'timeout_user' }) düşer. */
    timeoutUser(roomKey: string, userKey: string, seconds: number, reason?: string): boolean;
    removeTimeout(roomKey: string, userKey: string): boolean;

    // Bot protokolü: kanallar, üyeler, mesaj geçmişi, atma/yasaklama (Bot Manager 3.0 ve @voxnup/bot).
    /** Kanaldan atar ("Üyeleri At" izni, kişiden yüksek rol; denetim kaydına yazılır). */
    kickMember(channelKey: string, userKey: string): Promise<VoxModerationResult>;
    /** Yasaklar ("Üyeleri Engelle" izni, üst rol). reason en çok 255 karakter. */
    banMember(channelKey: string, userKey: string, reason?: string): Promise<VoxModerationResult>;
    unbanMember(channelKey: string, userKey: string): Promise<VoxModerationResult>;
    getBans(channelKey: string): Promise<VoxBan[]>;
    getChannels(): Promise<VoxChannel[]>;
    getChannel(channelKey: string): Promise<VoxChannel>;
    /** Sayfalı üye listesi ("Kanal Bilgilerini Görüntüle" izni). limit 1–1000 (100). */
    getMembers(channelKey: string, options?: { limit?: number; after?: string; userKeys?: string[] }): Promise<VoxMemberPage>;
    getMember(channelKey: string, userKey: string): Promise<VoxMember | null>;
    /** Ad / kullanıcı adı / takma ad başı eşleşen üyeler (Bot API v1). */
    searchMembers(channelKey: string, query: string, limit?: number): Promise<VoxMember[]>;
    /** Kanal emojileri ya da çıkartmaları (Bot API v1). */
    getEmojis(channelKey: string, type?: 'emoji' | 'sticker'): Promise<Array<{ id: string; name: string; type: 'emoji' | 'sticker'; url: string; animated: boolean; created_at: string | null }>>;
    getAllMembers(channelKey: string): Promise<VoxMember[]>;
    /** Oda geçmişi, en yeniden eskiye (limit 1–100, 50). "Mesaj Geçmişini Oku" izni. */
    getMessages(roomKey: string, options?: { limit?: number; before?: string; after?: string; around?: string }): Promise<VoxMessagePage>;
    getMessage(roomKey: string, messageKey: string): Promise<VoxMessage | null>;

    // Yetkiler (sonuç 10 sn önbellekte tutulur)
    /** Hata/zaman aşımında reddeder. */
    getMemberPerms(roomKey: string, userKey: string, timeoutMs?: number): Promise<VoxMemberPerms>;
    /** isOwner || isAdmin || perms.includes(perm). Hata/zaman aşımında false. */
    hasPerm(ctx: { roomKey: string; user: VoxUser } | { roomKey: string; userKey: string }, perm: VoxPerm): Promise<boolean>;
    /** "@username" (sunucu etiketi çözer); username yoksa displayName. */
    mention(user: VoxUser): string;

    // Kalıcı hafıza (states/<bot>/<dosya>.json) — değerler JSON'a çevrilebilir olmalı
    getState<T = any>(key: string, fileName?: string): T | null;
    /** persistent=true: hemen diske yazar (yoksa dakikada bir ve kapanışta) */
    setState(key: string, value: any, persistent?: boolean, fileName?: string): void;
    deleteState(key: string, fileName?: string): void;
    stateKeys(fileName?: string): string[];
    clearStateFile(fileName?: string): void;
    saveState(): void;

    // HTTP (yerel ağa erişim kapalı, zaman aşımı ve boyut sınırı var)
    fetch(url: string, options?: VoxFetchOptions): Promise<VoxFetchResponse>;

    // Avatar (Bot Manager 3.0+). 10 dakikada en çok 2 değişiklik; hata VoxAvatarError ile reddeder.
    /**
     * source: bots/ klasöründe görsel dosyası ("avatar.png"), http(s) adresi, data:image/...;base64,... ya da düz base64.
     * PNG/JPG/WebP/GIF (ilk kare), en çok 5 MB, en az 64x64; sunucu ortadan kare kırpar ve 512x512 PNG yapar.
     */
    setAvatar(source: string): Promise<VoxAvatarResult>;
    /** Avatarı kaldırır: varsayılan bot avatarlarından biri atanır. */
    removeAvatar(): Promise<VoxAvatarResult>;

    // Zamanlayıcılar
    every(ms: number, fn: () => void): number;
    after(ms: number, fn: () => void): number;
    cancel(timerId: number): void;

    // Komutlar
    command(name: string, handler: (ctx: VoxCommandContext) => any): this;
    command(name: string, options: VoxCommandOptions, handler: (ctx: VoxCommandContext) => any): this;
    readonly commands: Array<VoxCommandOptions & { name: string }>;

    // Slash (uygulama) komutları
    /** Bağlanınca kaydedilecek komutlar (slash: true ya da options verilenler) */
    readonly slashCommands: VoxSlashCommand[];
    /** false: bağlanınca otomatik kayıt yapılmaz. true: slash komutu yoksa da (boş liste) kaydeder */
    slashSync?: boolean;
    /** false: 2 sn'de yanıt vermeyen işleyici kendiliğinden ertelenmez */
    autoDefer?: boolean;
    /** Listeyi toplu kaydeder (listede olmayanlar silinir); channelKey: yalnız o kanal */
    registerCommands(commands: VoxSlashCommand[], channelKey?: string): Promise<{ channelKey: string; changed: boolean; commands: Array<VoxSlashCommand & { id: string }> }>;
    getRegisteredCommands(channelKey?: string): Promise<{ channelKey: string; commands: Array<VoxSlashCommand & { id: string }> }>;

    // Olay dinleyicileri (onXxx metotlarına alternatif). Olay adları: ready, message, command, messageEdited,
    // messageDeleted, sendFailed, typing, voiceRoomJoin, voiceRoomLeave, joinedVoiceRoom, joinRoomFailed,
    // moved, kicked, channelJoin, channelUpdated, friendRequest, friendAccepted, groupJoined, groupRemoved,
    // groupMembersChanged, groupUpdated, presence, memberTimedOut, memberTimeoutRemoved, serverError, disconnected, reconnected, rawEvent, stop, error,
    // interaction, commandsRegistered, addedToChannel, voiceReady, voiceFailed, voiceStart, voiceEnd, voiceLeave, voiceSpeakChanged,
    // component, modalSubmit, autocomplete, memberUpdated, voiceStateUpdate, threadCreate, threadUpdate, threadDelete, pinUpdate, commandsChanged, channelInfo,
    // messagesDeleted, reactionsCleared, presenceUpdate, automodTrigger, auditLogEntry, stageUpdate
    on(event: string, fn: (...args: any[]) => any): this;
    off(event: string, fn: (...args: any[]) => any): this;

    // --- Bot API v1 (eski sunucuda bu yöntemler VoxApiError 'not_supported' ile reddeder)
    /** Protokol seçimi: 'auto' (varsayılan; v1 yoksa v0) ya da 'v0' (hello gönderilmez). onLoad'da değil, alan olarak verin. */
    protocol?: 'auto' | 'v0';
    /** hello intents (varsayılan: channels, members, messages, message_content, dm, reactions, polls, typing, voice, interactions) */
    intents?: string[];
    /** Sunucu hata metinlerinin dili */
    locale?: 'tr' | 'en' | 'de' | 'ru' | 'az';
    /** false: kopunca oturumu sürdürme (resume), baştan hello */
    resume?: boolean;
    /** Bağlantının konuştuğu protokol: 1 ya da 0 */
    readonly apiVersion: 0 | 1;
    readonly apiInfo: VoxApiInfo;
    hasFeature(name: string): boolean;
    /** Ham v1 işlemi (ops.md). Hata: VoxApiError. */
    request<T = any>(op: string, data?: Record<string, any>, options?: { timeoutMs?: number }): Promise<T>;
    /** Düğme / seçim menüsü işleyicisi. match: tam custom_id, "önek" ("önek:..." ile başlayanlar), RegExp ya da yalnız fonksiyon (hepsi). */
    component(match: VoxComponentMatch, handler: (ctx: VoxInteractionContext) => any): this;
    component(handler: (ctx: VoxInteractionContext) => any): this;
    /** Form (modal) gönderimi işleyicisi */
    modal(match: VoxComponentMatch, handler: (ctx: VoxInteractionContext) => any): this;
    modal(handler: (ctx: VoxInteractionContext) => any): this;
    /** Otomatik tamamlama: öneri dizisi döndür ya da ctx.respond(...) */
    autocomplete(command: string, handler: (ctx: VoxInteractionContext) => any): this;
    autocomplete(handler: (ctx: VoxInteractionContext) => any): this;
    /** Bağlam menüsü komutu (sağ tık → Uygulamalar) */
    contextMenu(type: 'user' | 'message', name: string, handler: (ctx: VoxInteractionContext) => any): this;
    contextMenu(type: 'user' | 'message', name: string, options: { ephemeral?: boolean; ownerOnly?: boolean; cooldown?: number; requiredPerms?: string[]; nameLocalizations?: Record<string, string>; allow?(ctx: VoxInteractionContext): boolean }, handler: (ctx: VoxInteractionContext) => any): this;
    react(messageKey: string, emoji: string | VoxEmojiInput): Promise<{ changed: boolean }>;
    unreact(messageKey: string, emoji: string | VoxEmojiInput, userKey?: string): Promise<{ changed: boolean }>;
    /** Tepkileri temizler (Bot API v1; Mesajları Yönet): emoji verilirse yalnız o. */
    clearReactions(messageKey: string, emoji?: string | VoxEmojiInput): Promise<{ changed: boolean }>;
    /** Tepkiyi verenler (Bot API v1). all: bütün sayfalar. */
    getReactionUsers(messageKey: string, emoji: string | VoxEmojiInput, options?: { limit?: number; all?: boolean }): Promise<VoxUser[]>;
    /** Anketi erken bitirir (Bot API v1): botun kendi anketi ya da Mesajları Yönet. Zaten bittiyse changed:false. */
    endPoll(messageKey: string): Promise<{ changed: boolean; poll: VoxPoll | null }>;
    /** Bir şıkka oy verenler (Bot API v1). all: bütün sayfalar. */
    getPollVoters(messageKey: string, answerId: number, options?: { limit?: number; all?: boolean }): Promise<VoxUser[]>;
    /** Toplu silme (Bot API v1; 2–100 mesaj, Mesajları Yönet). Silinen anahtarlar. */
    deleteMessages(roomKey: string, messageKeys: string[], reason?: string): Promise<string[]>;
    muteUser(roomKey: string, userKey: string, on?: boolean): boolean;
    timeoutMember(channelKey: string, userKey: string, seconds: number | null, reason?: string): Promise<VoxMember>;
    addRole(channelKey: string, userKey: string, roleKey: string, reason?: string): Promise<{ changed: boolean }>;
    removeRole(channelKey: string, userKey: string, roleKey: string, reason?: string): Promise<{ changed: boolean }>;
    setNickname(channelKey: string, userKey: string, nickname: string | null, reason?: string): Promise<VoxMember>;
    getRoles(channelKey: string): Promise<VoxRoleInfo[]>;
    createDM(userKey: string): Promise<{ roomKey: string }>;
    getUser(userKey: string): Promise<VoxUser>;
    editProfile(o: { nickname: string }): Promise<VoxUser>;
    createThread(roomKey: string, options?: { name?: string; messageKey?: string; autoArchiveMinutes?: 60 | 1440 | 4320 | 10080; reason?: string }): Promise<VoxThread>;
    editThread(threadKey: string, patch: { name?: string; locked?: boolean; archived?: boolean; autoArchiveMinutes?: number; reason?: string }): Promise<VoxThread>;
    deleteThread(threadKey: string, reason?: string): Promise<any>;
    joinThread(threadKey: string): Promise<any>;
    leaveThread(threadKey: string): Promise<any>;
    getThreads(target: string | { channelKey: string }, options?: { archived?: boolean }): Promise<VoxThread[]>;
    createRoom(channelKey: string, room: VoxRoomInput): Promise<any>;
    editRoom(roomKey: string, patch: VoxRoomInput): Promise<any>;
    deleteRoom(roomKey: string, reason?: string): Promise<any>;
    createCategory(channelKey: string, name: string, reason?: string): Promise<{ categoryKey: string; name: string; position: number; raw: any }>;
    editCategory(categoryKey: string, name: string, reason?: string): Promise<{ categoryKey: string; name: string; position: number; raw: any }>;
    deleteCategory(categoryKey: string, reason?: string): Promise<any>;
    setPermissionOverwrite(target: string | { roomKey: string } | { categoryKey: string }, overwrite: VoxPermissionOverwrite, reason?: string): Promise<any>;
    deletePermissionOverwrite(target: string | { roomKey: string } | { categoryKey: string }, type: 'role' | 'member', id: string, reason?: string): Promise<any>;
    createRole(channelKey: string, role: VoxRoleInput): Promise<VoxRoleInfo>;
    editRole(channelKey: string, roleKey: string, patch: VoxRoleInput): Promise<VoxRoleInfo>;
    deleteRole(channelKey: string, roleKey: string, reason?: string): Promise<any>;
    /** @everyone hariç tüm roller, üstten alta */
    reorderRoles(channelKey: string, roleKeys: string[], reason?: string): Promise<VoxRoleInfo[]>;
    pinMessage(roomKey: string, messageKey: string): Promise<{ changed: boolean }>;
    unpinMessage(roomKey: string, messageKey: string): Promise<{ changed: boolean }>;
    getPins(roomKey: string): Promise<Array<{ messageKey: string; roomKey: string; pinnedBy: string | null; pinnedAt: string | null }>>;
    createInvite(channelKey: string, options?: { roomKey?: string; maxAgeSeconds?: 3600 | 86400 | 604800 | 0; maxUses?: 0 | 1 | 5 | 10 | 25 | 50 | 100; unique?: boolean; reason?: string }): Promise<VoxInvite>;
    getInvites(channelKey: string): Promise<VoxInvite[]>;
    deleteInvite(channelKey: string, code: string, reason?: string): Promise<any>;
    createWebhook(roomKey: string, name?: string, reason?: string): Promise<VoxWebhook>;
    getWebhooks(target: string | { channelKey: string }): Promise<VoxWebhook[]>;
    editWebhook(webhookKey: string, patch: { name?: string; roomKey?: string; reason?: string }): Promise<VoxWebhook>;
    deleteWebhook(webhookKey: string, reason?: string): Promise<any>;
    getAuditLog(channelKey: string, options?: { type?: string; userKey?: string; limit?: number; cursor?: string }): Promise<{ entries: VoxAuditEntry[]; next: string | null }>;
    onComponent?(ctx: VoxInteractionContext): void;
    onModalSubmit?(ctx: VoxInteractionContext): void;
    onAutocomplete?(ctx: VoxInteractionContext): void;
    onMemberUpdated?(member: VoxMember, info: { moderatorKey: string | null }): void;
    onVoiceStateUpdate?(state: { userKey: string; channelKey: string; roomKey: string | null; selfMute: boolean; selfDeaf: boolean; serverMute: boolean; serverDeaf: boolean; streaming: boolean; member: VoxMember | null; raw: any }): void;
    onThreadCreate?(thread: VoxThread): void;
    onThreadUpdate?(thread: VoxThread): void;
    onThreadDelete?(info: { threadKey: string; parentRoomKey: string; channelKey: string }): void;
    onPinUpdate?(info: { channelKey: string; roomKey: string; messageKey: string; pinned: boolean }): void;
    /** Toplu silme (Bot API v1; eski onMessageDeleted de mesaj başına çağrılır). */
    onMessagesDeleted?(info: { roomKey: string; channelKey: string; messageKeys: string[] }): void;
    /** Tepkiler temizlendi (emoji null: hepsi). */
    onReactionsCleared?(info: { roomKey: string; channelKey: string; messageKey: string; emoji: { name: string | null; id: string | null } | null }): void;
    /** Ankete oy verildi (intents'te 'polls'; şık başına bir olay). */
    onPollVote?(vote: VoxPollVote): void;
    /** Anket oyu geri alındı (oyunu değiştirende önce bu gelir). */
    onPollVoteRemove?(vote: VoxPollVote): void;
    /** Anket erken bitirildi (süresi kendiliğinden dolunca olay yok: poll.expiresAt). */
    onPollEnd?(info: { messageKey: string; roomKey: string; channelKey: string; endedBy: string | null; poll: VoxPoll | null }): void;
    /** Başkasının durumu (intents'te 'presence'; ayrıcalıklı). */
    onPresenceUpdate?(p: { userKey: string; status: 'online' | 'idle' | 'dnd' | 'offline'; activity: { type: 'playing' | 'listening' | 'custom'; text: string; icon_url?: string } | null }): void;
    /** AutoMod tetiklendi (intents'te 'moderation'). */
    onAutomodTrigger?(x: { channelKey: string; roomKey: string; userKey: string; rule: { id: string; name: string; type: string } | null; matched: string; action: { blocked: boolean; timeoutSeconds: number; alert: boolean }; kind: string | null; content: string }): void;
    /** Yeni denetim kaydı (intents'te 'moderation'; "Denetim Kaydını Görüntüle"). */
    onAuditLogEntry?(entry: { type: string; typeCode: number; userKey: string | null; targetUserKey: string | null; reason: string; data: Record<string, any>; createdAt: string | null }, info: { channelKey: string }): void;
    /** Sahne konuşmacıları / el kaldıranlar değişti. */
    onStageUpdate?(x: { roomKey: string; channelKey: string; speakers: string[]; raisedHands: string[] }): void;
    onCommandsChanged?(info: { channelKey: string }): void;
    onChannelInfo?(channel: VoxChannel): void;

    // Olaylar — ihtiyacın olanı override et
    onReady?(info: { reconnected: boolean; user: VoxUser }): void;
    onMessage?(text: string, user: VoxUser, roomKey: string, channelKey: string, msg: VoxMessage): void;
    /** this.command() ile tanımlanmamış komutlar (v1 imzası) */
    onCommand?(command: string, args: string, roomKey: string, channelKey: string, user: VoxUser, ctx: VoxCommandContext): void;
    /** this.command() ile tanımlanmamış slash komutu (registerCommands ile elle kaydedilenler) */
    onInteraction?(ctx: VoxCommandContext): void;
    /** Slash komutları kaydedildi */
    onCommandsRegistered?(info: { channelKey: string; changed: boolean; commands: Array<VoxSlashCommand & { id: string }> }): void;
    onMessageEdited?(msg: VoxMessage): void;
    onMessageDeleted?(info: { messageId: string; roomKey: string }): void;
    onSendFailed?(info: { roomKey: string; reason: "slow_mode" | "timeout" | string; waitSeconds?: number }): void;
    onTyping?(info: { roomKey: string; userKey: string; nickname: string }): void;
    onVoiceRoomJoin?(roomKey: string, channelKey: string, user: VoxUser): void;
    onVoiceRoomLeave?(roomKey: string, channelKey: string, user: VoxUser): void;
    onJoinedVoiceRoom?(info: { roomKey: string; roomName: string; channelName: string }): void;
    onJoinRoomFailed?(data: any): void;
    onMoved?(info: { roomKey: string; roomName: string; channelKey: string; by: string }): void;
    onKicked?(data: any): void;
    /** voice.join tamamlandı: VoxMan'a bağlanıldı */
    onVoiceReady?(info: { roomKey: string; canSpeak: boolean; channelKey: string | null }): void;
    /** voice.join reddedildi. reason: 'denied' (yetki/kural), 'room_full', 'limit' (ses odası sınırı), 'voxman' (bağlantı kurulamadı) */
    onVoiceFailed?(info: { roomKey: string; reason: string; error: string; channelKey: string | null }): void;
    onVoiceStart?(info: { source: string; roomKey: string; channelKey: string | null }): void;
    /** reason: 'finished' (kaynak bitti), 'stopped' (stop/yeni play), 'error' (açılamadı/koptu) */
    onVoiceEnd?(info: { source: string; roomKey: string; reason: "finished" | "stopped" | "error"; error: string | null; channelKey: string | null }): void;
    /** reason: 'leave' (voice.leave), 'kicked' (atıldı), 'afk', 'lost' (VoxMan bağlantısı koptu), 'disconnected' (Voxnup bağlantısı koptu) */
    onVoiceLeave?(info: { roomKey: string; reason: "leave" | "kicked" | "afk" | "lost" | "disconnected"; channelKey: string | null }): void;
    /** Konuşma izni değişti (sahne: konuşmacı yapıldı/indirildi; "Konuş" izni yok) */
    onVoiceSpeakChanged?(info: { roomKey: string; canSpeak: boolean; channelKey: string | null }): void;
    onChannelJoin?(channelKey: string, channelName: string, user: VoxUser): void;
    /** channelJoin'in zengin hâli (katılma zamanı, takma ad, roller, isBot) */
    onMemberJoined?(info: VoxMemberJoined): void;
    /** Ayrılma / atılma / yasaklanma (kind yalnız "Denetim Kaydını Görüntüle" izniyle dolu) */
    onMemberLeft?(info: VoxMemberLeft): void;
    /** Bot kanaldan çıkarıldı ya da ayrıldı */
    onRemovedFromChannel?(info: VoxMemberLeft): void;
    /** Görebildiği odalardaki her mesaja eklenen / kaldırılan tepki */
    onReactionAdd?(info: VoxReactionEvent): void;
    onReactionRemove?(info: VoxReactionEvent): void;
    /** Bot bir kanala eklendi (VoxBotMarket ya da kanal ayarları > Botlar). by: ekleyen kişi, bilinmiyorsa null. */
    onAddedToChannel?(channelKey: string, channelName: string, by: VoxUser | null): void;
    onChannelUpdated?(info: { channelKey: string }): void;
    onFriendRequest?(user: VoxUser): void;
    onFriendAccepted?(user: VoxUser): void;
    onGroupJoined?(info: { roomKey: string }): void;
    onGroupRemoved?(info: { roomKey: string }): void;
    onGroupMembersChanged?(info: { roomKey: string }): void;
    onGroupUpdated?(info: { roomKey: string }): void;
    onMemberTimedOut?(info: { channelKey: string; userKey: string; moderatorKey: string; seconds: number; expiresAt: any; reason: string }): void;
    onMemberTimeoutRemoved?(info: { channelKey: string; userKey: string; moderatorKey: string }): void;
    onPresence?(info: { userKey: string; status: number; statusText: any; presence: any }): void;
    onServerError?(info: { action: string; message: string }): void;
    onVoiceLocationFound?(roomKey: string, error: string | null): void;
    onDisconnected?(info: { reason: string }): void;
    onReconnected?(info: { count: number }): void;
    onRawEvent?(operation: string, data: any, event: any): void;
    onError?(error: any, where: string): void;
    onStop?(): void;
}

declare var bot_instance: VoxBot;
declare function setTimeout(fn: (...args: any[]) => void, ms?: number, ...args: any[]): number;
declare function setInterval(fn: (...args: any[]) => void, ms?: number, ...args: any[]): number;
declare function clearTimeout(id: number): void;
declare function clearInterval(id: number): void;
declare function fetch(url: string, options?: VoxFetchOptions): Promise<VoxFetchResponse>;
