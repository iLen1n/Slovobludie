// Сохранение текущего раунда, чтобы обновление страницы (или OBS) не сбрасывало игру.
const ROUND_STATE_KEY = 'slovobludie_round';
const ROUND_STATE_MAX_AGE_MS = 12 * 60 * 60 * 1000; // старше 12 часов — начинаем заново

function save_round_state() {
    try {
        if (!secret_word_id || is_game_finished) return;
        const state = {
            channel: String(channel_name || '').toLowerCase(),
            backend: game_backend,
            id: secret_word_id,
            secret: current_secret_word_data,
            start: roundStartTime,
            saved: Date.now(),
            words: [...checked_words.entries()],
            users: [...uniqUsers],
            uniqWords, repeatWords, hints_used,
            best: best_found_distance,
            bestHtml: best_match_container.innerHTML,
            lastHtml: last_words_container.innerHTML
        };
        localStorage.setItem(ROUND_STATE_KEY, JSON.stringify(state));
    } catch (e) {
        console.warn('Не удалось сохранить раунд:', e);
    }
}

function clear_round_state() {
    try { localStorage.removeItem(ROUND_STATE_KEY); } catch {}
}

function load_round_state() {
    try {
        const state = JSON.parse(localStorage.getItem(ROUND_STATE_KEY) || 'null');
        if (!state?.id) return null;
        if (state.channel !== String(channel_name || '').toLowerCase()) return null;
        if (state.backend !== game_backend) return null;
        if (Date.now() - (state.saved || 0) > ROUND_STATE_MAX_AGE_MS) return null;
        return state;
    } catch {
        return null;
    }
}

function apply_round_state(state) {
    checked_words.clear();
    for (const [w, v] of state.words || []) checked_words.set(w, v);
    uniqUsers.clear();
    for (const u of state.users || []) uniqUsers.add(u);
    uniqWords = state.uniqWords || 0;
    repeatWords = state.repeatWords || 0;
    hints_used = state.hints_used || 0;
    if (state.best) best_found_distance = state.best;
    if (state.start) roundStartTime = state.start;
    best_match_container.innerHTML = state.bestHtml || '';
    last_words_container.innerHTML = state.lastHtml || '';
    // без повторной анимации появления
    document.querySelectorAll('.guessing .msg').forEach(el => { el.style.animation = 'none'; el.style.opacity = '1'; el.style.gridTemplateRows = '1fr'; el.style.marginBottom = '10px'; });
}

setInterval(save_round_state, 2000);
window.addEventListener('beforeunload', save_round_state);
