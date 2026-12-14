// Odri — бот канала (аккаунт odri_theyork), пишет в чат о событиях игры.
// Токен берётся из адреса страницы (#odri_token=...) или из настроек (localStorage).
// Токен никогда не попадает в query-строку, чтобы не уходить на сервер.

const ODRI_LOGIN = 'odri_theyork';
const ODRI_TOKEN_KEY = 'odri_token';

let odri_client = null;
let odri_channel = '';
let odri_last_say = 0;

const ODRI_PHRASES = {
    win: [
        'Ильич доволен! @{user} угадал(а) слово «{word}» и становится котлеткой раунда 🐶',
        '@{user}, гав-гав! «{word}» — правильно! Котлетка раунда найдена 🍖',
        'Словоблудие окончено: @{user} назвал(а) «{word}». Писюнявчики, аплодируем 👏',
        'Есть! «{word}» от @{user}. Занесла в мавзолейный список победителей 📜'
    ],
    tip: [
        'Подсказка от Ильича: «{word}» (дистанция {distance}) 💡',
        'Принюхалась и нашла подсказку: «{word}», дистанция {distance} 🐾'
    ],
    round: [
        'Новое слово загадано! Пишите слова в чат, писюнявчики 🧠',
        'Ильич загадал новое слово. Гадаем! 🐶'
    ]
};

function odri_pick(list, vars = {}) {
    const text = list[Math.floor(Math.random() * list.length)];
    return text.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

function odri_get_token() {
    try {
        const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        const fromHash = hash.get('odri_token');
        if (fromHash) {
            localStorage.setItem(ODRI_TOKEN_KEY, fromHash);
            return fromHash;
        }
        return localStorage.getItem(ODRI_TOKEN_KEY) || '';
    } catch {
        return '';
    }
}

function odri_normalize_token(token) {
    token = String(token || '').trim();
    if (!token) return '';
    return token.startsWith('oauth:') ? token : 'oauth:' + token;
}

function odri_disconnect() {
    if (odri_client) {
        const prev = odri_client;
        odri_client = null;
        prev.disconnect().catch(() => {});
    }
}

async function odri_connect(channel) {
    odri_disconnect();
    const token = odri_normalize_token(odri_get_token());
    if (!token || !channel) return;
    odri_channel = channel;
    const client = new tmi.Client({
        options: { skipUpdatingEmotesets: true },
        identity: { username: ODRI_LOGIN, password: token },
        channels: [channel]
    });
    odri_client = client;
    try {
        await client.connect();
        console.log('Odri подключилась к чату', channel);
    } catch (e) {
        console.warn('Odri не смогла подключиться (проверь токен):', e);
        if (odri_client === client) odri_client = null;
    }
}

function odri_say(text) {
    if (!odri_client || !odri_channel) return;
    // небольшая защита от спама
    const now = Date.now();
    if (now - odri_last_say < 1500) return;
    odri_last_say = now;
    odri_client.say(odri_channel, text).catch(e => console.warn('Odri: не отправилось', e));
}

function odri_on_win(user, word) {
    if (!win_notification_enable) return;
    if (!user || user.username === 'podskazka' || user.username === 'test') return;
    odri_say(odri_pick(ODRI_PHRASES.win, { user: user['display-name'] || user.username, word }));
}

function odri_on_tip(word, distance) {
    odri_say(odri_pick(ODRI_PHRASES.tip, { word, distance }));
}

function odri_on_round() {
    if (!odri_round_announce) return;
    odri_say(odri_pick(ODRI_PHRASES.round));
}

let odri_round_announce = false;
