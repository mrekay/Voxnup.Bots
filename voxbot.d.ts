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
    message: VoxMessage;
    reply(text: string): Promise<VoxSendResult | null>;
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

    // Ses odası (bot ses göndermez)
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

    // Olay dinleyicileri (onXxx metotlarına alternatif). Olay adları: ready, message, command, messageEdited,
    // messageDeleted, sendFailed, typing, voiceRoomJoin, voiceRoomLeave, joinedVoiceRoom, joinRoomFailed,
    // moved, kicked, channelJoin, channelUpdated, friendRequest, friendAccepted, groupJoined, groupRemoved,
    // groupMembersChanged, groupUpdated, presence, memberTimedOut, memberTimeoutRemoved, serverError, disconnected, reconnected, rawEvent, stop, error
    on(event: string, fn: (...args: any[]) => any): this;
    off(event: string, fn: (...args: any[]) => any): this;

    // Olaylar — ihtiyacın olanı override et
    onReady?(info: { reconnected: boolean; user: VoxUser }): void;
    onMessage?(text: string, user: VoxUser, roomKey: string, channelKey: string, msg: VoxMessage): void;
    /** this.command() ile tanımlanmamış komutlar (v1 imzası) */
    onCommand?(command: string, args: string, roomKey: string, channelKey: string, user: VoxUser, ctx: VoxCommandContext): void;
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
    onChannelJoin?(channelKey: string, channelName: string, user: VoxUser): void;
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
