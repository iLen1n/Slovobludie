// Сообщения в чат от имени подключённого аккаунта (у iLen1n это бот Одри, odri_theyork).
// Токен берётся из адреса страницы (#odri_token=... или #access_token=... после входа через Twitch)
// или из настроек (localStorage). Токен никогда не попадает в query-строку.

// Client ID приложения odri_theyork_bot на dev.twitch.tv (публичный, не секрет)
const TWITCH_CLIENT_ID = 'j5p9ivhy3h3krju6m12qcfuvuh3xai';
const ODRI_LOGIN = 'odri_theyork';
const ODRI_TOKEN_KEY = 'odri_token';
const ODRI_LOGIN_KEY = 'odri_login';

let odri_client = null;
let odri_channel = '';
let odri_last_say = 0;

const ODRI_PHRASES = {
    win: [
        '@{user} угадывает слово! Это слово — {WORD}'
    ],
    round: [
        'Новое слово загадано! Пишите слова в чат, писюнявчики 🧠',
        'Одри загадала новое слово. Гадаем! 🎀'
    ]
};

function odri_pick(list, vars = {}) {
    const text = list[Math.floor(Math.random() * list.length)];
    return text.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

function odri_get_token() {
    try {
        const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        const fromHash = hash.get('odri_token') || hash.get('access_token');
        if (fromHash) {
            if (localStorage.getItem(ODRI_TOKEN_KEY) !== fromHash) localStorage.removeItem(ODRI_LOGIN_KEY);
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
    const login = await odri_validate_login(token);
    odri_channel = channel;
    const client = new tmi.Client({
        options: { skipUpdatingEmotesets: true },
        identity: { username: login || (String(channel).toLowerCase() === 'ilen1n' ? ODRI_LOGIN : channel), password: token },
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
    odri_say(odri_pick(ODRI_PHRASES.win, { user: user['display-name'] || user.username, WORD: String(word || '').toUpperCase() }));
}

function odri_on_round() {
    if (!odri_round_announce) return;
    odri_say(odri_pick(ODRI_PHRASES.round));
}

let odri_round_announce = false;

// Одри пишет загаданное слово в чат как обычный зритель.
// Сообщение придёт в игру через чат и засчитается как победа.
function odri_guess_secret() {
    const word = current_secret_word_data?.secret_word;
    if (!word) {
        addTextToLastWords('Одри не знает слово: на этом источнике слов оно скрыто');
        return;
    }
    if (odri_client) {
        odri_last_say = 0;
        odri_say(word);
    } else if (typeof enqueue_guess === 'function') {
        // Одри не подключена — засчитываем угадывание локально
        enqueue_guess({ username: ODRI_LOGIN, 'display-name': 'Odri', 'user-id': '' }, '#ff5c9a', word);
    }
}

// Узнаём, чей это токен (логин аккаунта), через Twitch
async function odri_validate_login(token) {
    const raw = String(token || '').replace(/^oauth:/, '');
    try {
        const cached = localStorage.getItem(ODRI_LOGIN_KEY);
        if (cached) return cached;
    } catch {}
    try {
        const r = await fetch('https://id.twitch.tv/oauth2/validate', { headers: { Authorization: 'OAuth ' + raw } });
        if (!r.ok) return '';
        const data = await r.json();
        if (data?.login) {
            try { localStorage.setItem(ODRI_LOGIN_KEY, data.login); } catch {}
            return data.login;
        }
    } catch (e) {
        console.warn('Не удалось проверить токен:', e);
    }
    return '';
}

// Кнопка «Подключить Twitch»: вход в аккаунт, от имени которого пишутся сообщения
function odri_auth_url() {
    const redirect = window.location.origin + window.location.pathname;
    const params = new URLSearchParams({
        response_type: 'token',
        client_id: TWITCH_CLIENT_ID,
        redirect_uri: redirect,
        scope: 'chat:read chat:edit',
        force_verify: 'true'
    });
    return 'https://id.twitch.tv/oauth2/authorize?' + params.toString();
}

async function odri_refresh_account_status() {
    const status = document.getElementById('chat-account-status');
    const input = document.getElementById('odri-token');
    if (!status) return;
    const token = (input && input.value.trim()) || odri_get_token();
    if (!token) { status.textContent = 'Не подключено'; return; }
    status.textContent = 'Проверяю…';
    const login = await odri_validate_login(odri_normalize_token(token));
    status.textContent = login ? 'Пишет от имени: ' + login : 'Токен не работает — подключи заново';
}

(function odri_setup_auth_ui() {
    const btn = document.getElementById('chat-connect-btn');
    const input = document.getElementById('odri-token');
    const fromRedirect = new URLSearchParams(window.location.hash.replace(/^#/, '')).get('access_token');
    if (fromRedirect) {
        odri_get_token(); // сохранит токен
        if (input) input.value = fromRedirect;
        // убираем токен из адресной строки
        try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch {}
        // сразу открыть настройки, чтобы было видно результат
        setTimeout(() => { if (typeof panel_open_tab === 'function') panel_open_tab('settings'); }, 0);
    }
    if (btn) {
        if (!TWITCH_CLIENT_ID) {
            btn.disabled = true;
            btn.title = 'Кнопка заработает после настройки Client ID';
        }
        btn.addEventListener('click', () => { if (TWITCH_CLIENT_ID) window.location.href = odri_auth_url(); });
    }
    if (input) input.addEventListener('change', () => { try { localStorage.removeItem(ODRI_LOGIN_KEY); } catch {} odri_refresh_account_status(); });
    odri_refresh_account_status();
})();
