// Страница в обычном браузере: вкладки «Инструкция» и «Настройки», без игры.
let panel_current_tab = null;

function panel_open_tab(tab) {
    panel_current_tab = tab;
    document.querySelectorAll('.panel-tab').forEach(btn => {
        const on = btn.dataset.tab === tab;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const instructions = document.getElementById('instructions');
    const settings = document.getElementById('settings');
    if (instructions) instructions.style.display = tab === 'instructions' ? 'block' : 'none';
    if (settings) settings.style.display = tab === 'settings' ? 'block' : 'none';
    if (tab === 'settings' && typeof loadWordgunOptions === 'function'
        && typeof gameBackendInput !== 'undefined' && gameBackendInput?.value === 'wordgun') {
        loadWordgunOptions();
    }
}

function show_control_page() {
    document.body.classList.add('panel-mode');
    if (typeof disconnect_chat_connection === 'function') disconnect_chat_connection();
    if (typeof odri_disconnect === 'function') odri_disconnect();
    // без канала сразу открываем настройки
    panel_open_tab(panel_current_tab || (channel_name ? 'instructions' : 'settings'));
}

document.querySelectorAll('.panel-tab').forEach(btn => {
    btn.addEventListener('click', () => panel_open_tab(btn.dataset.tab));
});
