// Voxnup Bot SDK — Bot Manager v2 tip tanımları (VS Code otomatik tamamlama için).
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
    raw?: any;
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
    reply(text: string): Promise<VoxSendResult | null>;
    delete(): boolean;
    edit(text: string): Promise<VoxSendResult | null>;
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
    reply(text: string, options?: { ephemeral?: boolean }): Promise<VoxSendResult | VoxInteractionResult | null>;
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

interface VoxInteractionResult { type: "reply" | "followup" | "defer"; messageKey: string; }
interface VoxRole { id: string; name: string; color: string; everyone: boolean; }
interface VoxRoom { id: string; name: string; type: number; }

/** Slash komutu seçeneği. Zorunlu seçenekler isteğe bağlılardan önce gelir; en çok 25. */
interface VoxSlashOption {
    /** Küçük harf (Türkçe dahil), rakam, _ ve -; en çok 32 */
    name: string;
    description?: string;
    type?: "string" | "integer" | "number" | "boolean" | "user" | "role" | "room";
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

/** Ses gönderme (bot.voice). Bot sahibinin makinesinden VoxMan'a sıradan bir katılımcı gibi bağlanır. */
interface VoxVoiceState {
    roomKey: string | null;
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

interface VoxVoice {
    /**
     * Sesli odaya katılır (kullanıcılarla aynı yetki: Bağlan, oda limiti, zaman aşımı).
     * Yalnız kanalın sesli/sahne odaları. Başka odadaysa oradan çıkar.
     * Reddedilirse (yetki yok, oda dolu, VoxMan'a ulaşılamadı) Promise reddedilir.
     */
    join(roomKey: string, timeoutMs?: number): Promise<{ roomKey: string; canSpeak: boolean }>;
    /** Odadan çıkar; çalan ses durur. */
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
}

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
    sendMessage(message: string, roomKey: string, channelKey?: string): Promise<VoxSendResult | null>;
    sendDirectMessage(userKey: string, message: string): Promise<VoxSendResult | null>;
    editMessage(messageKey: string, message: string, roomKey: string): Promise<VoxSendResult | null>;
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
    // interaction, commandsRegistered, addedToChannel, voiceReady, voiceFailed, voiceStart, voiceEnd, voiceLeave, voiceSpeakChanged
    on(event: string, fn: (...args: any[]) => any): this;
    off(event: string, fn: (...args: any[]) => any): this;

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
    onVoiceReady?(info: { roomKey: string; canSpeak: boolean }): void;
    /** voice.join reddedildi. reason: 'denied' (yetki/kural), 'room_full', 'voxman' (bağlantı kurulamadı) */
    onVoiceFailed?(info: { roomKey: string; reason: string; error: string }): void;
    onVoiceStart?(info: { source: string; roomKey: string }): void;
    /** reason: 'finished' (kaynak bitti), 'stopped' (stop/yeni play), 'error' (açılamadı/koptu) */
    onVoiceEnd?(info: { source: string; roomKey: string; reason: "finished" | "stopped" | "error"; error: string | null }): void;
    /** reason: 'leave' (voice.leave), 'kicked' (atıldı/AFK), 'lost' (VoxMan bağlantısı koptu), 'disconnected' (Voxnup bağlantısı koptu) */
    onVoiceLeave?(info: { roomKey: string; reason: "leave" | "kicked" | "lost" | "disconnected" }): void;
    /** Konuşma izni değişti (sahne: konuşmacı yapıldı/indirildi; "Konuş" izni yok) */
    onVoiceSpeakChanged?(info: { roomKey: string; canSpeak: boolean }): void;
    onChannelJoin?(channelKey: string, channelName: string, user: VoxUser): void;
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
