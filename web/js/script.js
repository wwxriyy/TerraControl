(() => {
  'use strict';

  const WS_PORT = 81;
  const DEFAULT_HOST = '192.168.1.18';
  const HOST_KEY = 'terracontrol.host';
  const CACHE_KEY = 'terracontrol.cache';
  const LANG_KEY = 'terracontrol.lang';
  const RELAY_COUNT = 4;
  const STALE_MS = 5000;
  const RECONNECT_MS = 3000;
  const HISTORY_STEP_MS = 10000;
  const HISTORY_MAX = 144;
  const LOG_MAX = 60;

  const LANGS = ['en', 'pl', 'ru', 'uk'];
  const LOCALES = { en: 'en-GB', pl: 'pl-PL', ru: 'ru-RU', uk: 'uk-UA' };

  const STR = {
    en: {
      doc_title: 'TerraControl — terrarium control',
      subtitle: 'Terrarium control',
      language: 'Language',
      conn_connecting: 'Connecting…',
      conn_online: 'Connected to ESP32',
      conn_offline: 'No connection',
      conn_offline_cached: 'No connection · showing saved data',
      chip_ip: 'Controller IP',
      chip_uptime: 'Uptime',
      settings_title: 'Connection settings',
      poland: 'Poland',
      warsaw: 'Warsaw',
      climate_title: 'Climate',
      temperature: 'Temperature',
      humidity: 'Humidity',
      range: 'min {min} · max {max}',
      sensor_note: 'No sensor connected. Temperature and humidity will appear once a DHT22 is connected — enable <code>HAS_DHT</code> in the firmware.',
      overview_title: 'Overview',
      on_of: 'of {n} on',
      automation: 'Automation',
      timezone: 'Time zone',
      relay_count: 'Number of relays',
      all_on: 'Turn all on',
      all_off: 'Turn all off',
      channels_one: '{n} channel',
      channels_other: '{n} channels',
      relays_title: 'Relays',
      journal_title: 'Event log',
      log_none: 'No events',
      log_count: 'Entries: {n}',
      log_empty: 'Manual switching, timers and schedules will show up here.',
      clear: 'Clear',
      footer_credit: 'Created by @wwxriyy',
      modal_title: 'Connect to the controller',
      modal_text: 'Enter the ESP32 IP address or the name <code>terracontrol.local</code>. The IP appears on the OLED screen for a few seconds after it joins Wi‑Fi.',
      modal_label: 'Controller address',
      reset: 'Reset',
      cancel: 'Cancel',
      save: 'Save',
      relay_n: 'Relay {n}',
      rename_relay: 'Rename relay {n}',
      rename_title: 'Rename',
      relay_name_aria: 'Relay {n} name',
      power_aria: 'Relay {n} power',
      change_icon: 'Change relay {n} icon',
      change_icon_title: 'Change icon',
      icon_label: 'Relay icon',
      icon_0: 'Lamp',
      icon_1: 'Heating',
      icon_2: 'Misting',
      icon_3: 'Fan',
      def_0: 'Lighting',
      def_1: 'Heating',
      def_2: 'Misting',
      def_3: 'Ventilation',
      state_on: 'On',
      state_off: 'Off',
      mode_manual: 'Manual',
      mode_timer: 'Timer',
      mode_schedule: 'Schedule',
      remaining: 'Remaining',
      tab_timer: 'Timer',
      tab_sched: 'Schedule',
      timer_pane: 'Turn on for a set time',
      preset_5: '5 min',
      preset_15: '15 min',
      preset_30: '30 min',
      preset_60: '1 h',
      preset_120: '2 h',
      custom_time: 'Custom time, min',
      start: 'Start',
      timer_hint: 'The relay turns off by itself when time is up. Maximum is 24 hours.',
      sched_pane: 'Run on a daily schedule',
      sched_from: 'Turn on at',
      sched_to: 'Turn off at',
      apply: 'Apply',
      disable: 'Disable',
      sched_hint: 'Times follow Poland (CET/CEST, daylight saving is automatic). If the off time is earlier than the on time, the interval runs past midnight.',
      unit_d: 'd',
      unit_h: 'h',
      unit_min: 'min',
      dbm: 'dBm',
      toast_no_link: 'No connection to ESP32',
      err_timer_range: 'Enter a time from 1 to 1440 minutes',
      err_sched_empty: 'Set both on and off times',
      err_sched_same: 'On and off times are the same',
      confirm_hide: 'Relays that get hidden will be turned off. Continue?',
      log_connected: 'Connected to {host}',
      log_lost: 'Connection to ESP32 lost',
      log_host: 'Controller address: {host}',
      log_all_on: 'All relays turned on',
      log_all_off: 'All relays turned off',
      log_count_set: 'Number of relays: {n}',
      ev_manual_on: '{name}: turned on manually',
      ev_manual_off: '{name}: turned off manually',
      ev_timer_start: '{name}: timer set for {v} min',
      ev_timer_end: '{name}: timer finished, relay turned off',
      ev_timer_cancel: '{name}: timer cancelled',
      ev_sched_on: '{name}: turned on by schedule',
      ev_sched_off: '{name}: turned off by schedule',
      ev_sched_set: '{name}: schedule saved',
      ev_mode_manual: '{name}: schedule disabled',
      ev_renamed: 'Relay renamed: {name}',
    },
    pl: {
      doc_title: 'TerraControl — sterowanie terrarium',
      subtitle: 'Sterowanie terrarium',
      language: 'Język',
      conn_connecting: 'Łączenie…',
      conn_online: 'Połączono z ESP32',
      conn_offline: 'Brak połączenia',
      conn_offline_cached: 'Brak połączenia · zapisane dane',
      chip_ip: 'IP sterownika',
      chip_uptime: 'Czas pracy',
      settings_title: 'Ustawienia połączenia',
      poland: 'Polska',
      warsaw: 'Warszawa',
      climate_title: 'Mikroklimat',
      temperature: 'Temperatura',
      humidity: 'Wilgotność',
      range: 'min {min} · maks {max}',
      sensor_note: 'Czujnik nie jest podłączony. Temperatura i wilgotność pojawią się po podłączeniu DHT22 — włącz <code>HAS_DHT</code> w oprogramowaniu.',
      overview_title: 'Podsumowanie',
      on_of: 'z {n} włączone',
      automation: 'Automatyka',
      timezone: 'Strefa czasowa',
      relay_count: 'Liczba przekaźników',
      all_on: 'Włącz wszystko',
      all_off: 'Wyłącz wszystko',
      channels_one: '{n} kanał',
      channels_few: '{n} kanały',
      channels_many: '{n} kanałów',
      channels_other: '{n} kanału',
      relays_title: 'Przekaźniki',
      journal_title: 'Dziennik zdarzeń',
      log_none: 'Brak zdarzeń',
      log_count: 'Wpisy: {n}',
      log_empty: 'Tutaj pojawią się ręczne przełączenia, timery i harmonogramy.',
      clear: 'Wyczyść',
      footer_credit: 'Autor: @wwxriyy',
      modal_title: 'Połączenie ze sterownikiem',
      modal_text: 'Podaj adres IP ESP32 lub nazwę <code>terracontrol.local</code>. IP pojawia się na ekranie OLED na kilka sekund po połączeniu z Wi‑Fi.',
      modal_label: 'Adres sterownika',
      reset: 'Resetuj',
      cancel: 'Anuluj',
      save: 'Zapisz',
      relay_n: 'Przekaźnik {n}',
      rename_relay: 'Zmień nazwę przekaźnika {n}',
      rename_title: 'Zmień nazwę',
      relay_name_aria: 'Nazwa przekaźnika {n}',
      power_aria: 'Zasilanie przekaźnika {n}',
      change_icon: 'Zmień ikonę przekaźnika {n}',
      change_icon_title: 'Zmień ikonę',
      icon_label: 'Ikona przekaźnika',
      icon_0: 'Lampa',
      icon_1: 'Ogrzewanie',
      icon_2: 'Zraszanie',
      icon_3: 'Wentylator',
      def_0: 'Oświetlenie',
      def_1: 'Ogrzewanie',
      def_2: 'Zraszanie',
      def_3: 'Wentylacja',
      state_on: 'Włączony',
      state_off: 'Wyłączony',
      mode_manual: 'Ręcznie',
      mode_timer: 'Timer',
      mode_schedule: 'Harmonogram',
      remaining: 'Pozostało',
      tab_timer: 'Timer',
      tab_sched: 'Harmonogram',
      timer_pane: 'Włącz na określony czas',
      preset_5: '5 min',
      preset_15: '15 min',
      preset_30: '30 min',
      preset_60: '1 godz.',
      preset_120: '2 godz.',
      custom_time: 'Własny czas, min',
      start: 'Uruchom',
      timer_hint: 'Po upływie czasu przekaźnik wyłączy się sam. Maksymalnie 24 godziny.',
      sched_pane: 'Praca według harmonogramu codziennie',
      sched_from: 'Włącz o',
      sched_to: 'Wyłącz o',
      apply: 'Zastosuj',
      disable: 'Wyłącz',
      sched_hint: 'Czas według Polski (CET/CEST, zmiana na czas letni jest automatyczna). Jeśli wyłączenie jest wcześniej niż włączenie, przedział przechodzi przez północ.',
      unit_d: 'd',
      unit_h: 'godz.',
      unit_min: 'min',
      dbm: 'dBm',
      toast_no_link: 'Brak połączenia z ESP32',
      err_timer_range: 'Podaj czas od 1 do 1440 minut',
      err_sched_empty: 'Podaj czas włączenia i wyłączenia',
      err_sched_same: 'Czasy włączenia i wyłączenia są takie same',
      confirm_hide: 'Ukryte przekaźniki zostaną wyłączone. Kontynuować?',
      log_connected: 'Połączono z {host}',
      log_lost: 'Utracono połączenie z ESP32',
      log_host: 'Adres sterownika: {host}',
      log_all_on: 'Wszystkie przekaźniki włączone',
      log_all_off: 'Wszystkie przekaźniki wyłączone',
      log_count_set: 'Liczba przekaźników: {n}',
      ev_manual_on: '{name}: włączono ręcznie',
      ev_manual_off: '{name}: wyłączono ręcznie',
      ev_timer_start: '{name}: timer na {v} min',
      ev_timer_end: '{name}: timer zakończony, przekaźnik wyłączony',
      ev_timer_cancel: '{name}: timer anulowany',
      ev_sched_on: '{name}: włączono według harmonogramu',
      ev_sched_off: '{name}: wyłączono według harmonogramu',
      ev_sched_set: '{name}: harmonogram zapisany',
      ev_mode_manual: '{name}: harmonogram wyłączony',
      ev_renamed: 'Zmieniono nazwę przekaźnika: {name}',
    },
    ru: {
      doc_title: 'TerraControl — управление террариумом',
      subtitle: 'Управление террариумом',
      language: 'Язык',
      conn_connecting: 'Подключение…',
      conn_online: 'Подключено к ESP32',
      conn_offline: 'Нет связи',
      conn_offline_cached: 'Нет связи · показаны сохранённые данные',
      chip_ip: 'IP контроллера',
      chip_uptime: 'В сети',
      settings_title: 'Настройки подключения',
      poland: 'Польша',
      warsaw: 'Варшава',
      climate_title: 'Микроклимат',
      temperature: 'Температура',
      humidity: 'Влажность',
      range: 'мин {min} · макс {max}',
      sensor_note: 'Датчик не подключён. Температура и влажность появятся после подключения DHT22 — включите <code>HAS_DHT</code> в прошивке.',
      overview_title: 'Сводка',
      on_of: 'из {n} включено',
      automation: 'Автоматика',
      timezone: 'Часовой пояс',
      relay_count: 'Количество реле',
      all_on: 'Включить всё',
      all_off: 'Выключить всё',
      channels_one: '{n} канал',
      channels_few: '{n} канала',
      channels_many: '{n} каналов',
      channels_other: '{n} канала',
      relays_title: 'Реле',
      journal_title: 'Журнал событий',
      log_none: 'Событий нет',
      log_count: 'Записей: {n}',
      log_empty: 'Здесь появятся включения, срабатывания таймеров и расписаний.',
      clear: 'Очистить',
      footer_credit: 'Создано @wwxriyy',
      modal_title: 'Подключение к контроллеру',
      modal_text: 'Укажите IP-адрес ESP32 или имя <code>terracontrol.local</code>. IP на несколько секунд появляется на OLED-экране после подключения к Wi‑Fi.',
      modal_label: 'Адрес контроллера',
      reset: 'Сбросить',
      cancel: 'Отмена',
      save: 'Сохранить',
      relay_n: 'Реле {n}',
      rename_relay: 'Переименовать реле {n}',
      rename_title: 'Переименовать',
      relay_name_aria: 'Название реле {n}',
      power_aria: 'Питание реле {n}',
      change_icon: 'Сменить иконку реле {n}',
      change_icon_title: 'Сменить иконку',
      icon_label: 'Иконка реле',
      icon_0: 'Лампа',
      icon_1: 'Обогрев',
      icon_2: 'Увлажнение',
      icon_3: 'Вентилятор',
      def_0: 'Освещение',
      def_1: 'Обогрев',
      def_2: 'Увлажнение',
      def_3: 'Вентиляция',
      state_on: 'Включено',
      state_off: 'Выключено',
      mode_manual: 'Вручную',
      mode_timer: 'Таймер',
      mode_schedule: 'Расписание',
      remaining: 'Осталось',
      tab_timer: 'Таймер',
      tab_sched: 'Расписание',
      timer_pane: 'Включить на время',
      preset_5: '5 мин',
      preset_15: '15 мин',
      preset_30: '30 мин',
      preset_60: '1 час',
      preset_120: '2 часа',
      custom_time: 'Своё время, мин',
      start: 'Запустить',
      timer_hint: 'По окончании реле выключится само. Максимум — 24 часа.',
      sched_pane: 'Работа по расписанию каждый день',
      sched_from: 'Включать в',
      sched_to: 'Выключать в',
      apply: 'Применить',
      disable: 'Отключить',
      sched_hint: 'Время — по Польше (CET/CEST, переход на летнее время автоматический). Если выключение раньше включения, интервал проходит через полночь.',
      unit_d: 'д',
      unit_h: 'ч',
      unit_min: 'мин',
      dbm: 'дБм',
      toast_no_link: 'Нет связи с ESP32',
      err_timer_range: 'Введите время от 1 до 1440 минут',
      err_sched_empty: 'Укажите время включения и выключения',
      err_sched_same: 'Время включения и выключения совпадают',
      confirm_hide: 'Скрываемые реле будут выключены. Продолжить?',
      log_connected: 'Подключено к {host}',
      log_lost: 'Связь с ESP32 потеряна',
      log_host: 'Адрес контроллера: {host}',
      log_all_on: 'Все реле включены',
      log_all_off: 'Все реле выключены',
      log_count_set: 'Количество реле: {n}',
      ev_manual_on: '{name}: включено вручную',
      ev_manual_off: '{name}: выключено вручную',
      ev_timer_start: '{name}: таймер на {v} мин',
      ev_timer_end: '{name}: таймер завершён, реле выключено',
      ev_timer_cancel: '{name}: таймер отменён',
      ev_sched_on: '{name}: включено по расписанию',
      ev_sched_off: '{name}: выключено по расписанию',
      ev_sched_set: '{name}: расписание сохранено',
      ev_mode_manual: '{name}: расписание отключено',
      ev_renamed: 'Реле переименовано: {name}',
    },
    uk: {
      doc_title: 'TerraControl — керування тераріумом',
      subtitle: 'Керування тераріумом',
      language: 'Мова',
      conn_connecting: 'Підключення…',
      conn_online: 'Підключено до ESP32',
      conn_offline: 'Немає зв’язку',
      conn_offline_cached: 'Немає зв’язку · показано збережені дані',
      chip_ip: 'IP контролера',
      chip_uptime: 'У мережі',
      settings_title: 'Налаштування підключення',
      poland: 'Польща',
      warsaw: 'Варшава',
      climate_title: 'Мікроклімат',
      temperature: 'Температура',
      humidity: 'Вологість',
      range: 'мін {min} · макс {max}',
      sensor_note: 'Датчик не підключено. Температура та вологість з’являться після підключення DHT22 — увімкніть <code>HAS_DHT</code> у прошивці.',
      overview_title: 'Зведення',
      on_of: 'із {n} увімкнено',
      automation: 'Автоматика',
      timezone: 'Часовий пояс',
      relay_count: 'Кількість реле',
      all_on: 'Увімкнути все',
      all_off: 'Вимкнути все',
      channels_one: '{n} канал',
      channels_few: '{n} канали',
      channels_many: '{n} каналів',
      channels_other: '{n} каналу',
      relays_title: 'Реле',
      journal_title: 'Журнал подій',
      log_none: 'Подій немає',
      log_count: 'Записів: {n}',
      log_empty: 'Тут з’являться ручні перемикання, спрацювання таймерів і розкладів.',
      clear: 'Очистити',
      footer_credit: 'Створено @wwxriyy',
      modal_title: 'Підключення до контролера',
      modal_text: 'Вкажіть IP-адресу ESP32 або ім’я <code>terracontrol.local</code>. IP на кілька секунд з’являється на OLED-екрані після підключення до Wi‑Fi.',
      modal_label: 'Адреса контролера',
      reset: 'Скинути',
      cancel: 'Скасувати',
      save: 'Зберегти',
      relay_n: 'Реле {n}',
      rename_relay: 'Перейменувати реле {n}',
      rename_title: 'Перейменувати',
      relay_name_aria: 'Назва реле {n}',
      power_aria: 'Живлення реле {n}',
      change_icon: 'Змінити іконку реле {n}',
      change_icon_title: 'Змінити іконку',
      icon_label: 'Іконка реле',
      icon_0: 'Лампа',
      icon_1: 'Обігрів',
      icon_2: 'Зволоження',
      icon_3: 'Вентилятор',
      def_0: 'Освітлення',
      def_1: 'Обігрів',
      def_2: 'Зволоження',
      def_3: 'Вентиляція',
      state_on: 'Увімкнено',
      state_off: 'Вимкнено',
      mode_manual: 'Вручну',
      mode_timer: 'Таймер',
      mode_schedule: 'Розклад',
      remaining: 'Залишилось',
      tab_timer: 'Таймер',
      tab_sched: 'Розклад',
      timer_pane: 'Увімкнути на певний час',
      preset_5: '5 хв',
      preset_15: '15 хв',
      preset_30: '30 хв',
      preset_60: '1 год',
      preset_120: '2 год',
      custom_time: 'Свій час, хв',
      start: 'Запустити',
      timer_hint: 'Після завершення реле вимкнеться саме. Максимум — 24 години.',
      sched_pane: 'Робота за розкладом щодня',
      sched_from: 'Вмикати о',
      sched_to: 'Вимикати о',
      apply: 'Застосувати',
      disable: 'Вимкнути',
      sched_hint: 'Час за Польщею (CET/CEST, перехід на літній час автоматичний). Якщо вимкнення раніше за вмикання, інтервал переходить через північ.',
      unit_d: 'д',
      unit_h: 'год',
      unit_min: 'хв',
      dbm: 'дБм',
      toast_no_link: 'Немає зв’язку з ESP32',
      err_timer_range: 'Введіть час від 1 до 1440 хвилин',
      err_sched_empty: 'Вкажіть час увімкнення та вимкнення',
      err_sched_same: 'Час увімкнення та вимкнення збігається',
      confirm_hide: 'Приховані реле буде вимкнено. Продовжити?',
      log_connected: 'Підключено до {host}',
      log_lost: 'Зв’язок з ESP32 втрачено',
      log_host: 'Адреса контролера: {host}',
      log_all_on: 'Усі реле увімкнено',
      log_all_off: 'Усі реле вимкнено',
      log_count_set: 'Кількість реле: {n}',
      ev_manual_on: '{name}: увімкнено вручну',
      ev_manual_off: '{name}: вимкнено вручну',
      ev_timer_start: '{name}: таймер на {v} хв',
      ev_timer_end: '{name}: таймер завершено, реле вимкнено',
      ev_timer_cancel: '{name}: таймер скасовано',
      ev_sched_on: '{name}: увімкнено за розкладом',
      ev_sched_off: '{name}: вимкнено за розкладом',
      ev_sched_set: '{name}: розклад збережено',
      ev_mode_manual: '{name}: розклад вимкнено',
      ev_renamed: 'Реле перейменовано: {name}',
    },
  };

  function detectLang() {
    let saved = null;
    try { saved = localStorage.getItem(LANG_KEY); } catch (_) {}
    if (LANGS.includes(saved)) return saved;
    const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
    for (const l of list) {
      const code = String(l).slice(0, 2).toLowerCase();
      if (LANGS.includes(code)) return code;
    }
    return 'en';
  }

  let lang = detectLang();
  let warsawFmt = null;
  let warsawDateFmt = null;

  function buildFormatters() {
    const loc = LOCALES[lang];
    warsawFmt = new Intl.DateTimeFormat(loc, { timeZone: 'Europe/Warsaw', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    warsawDateFmt = new Intl.DateTimeFormat(loc, { timeZone: 'Europe/Warsaw', weekday: 'short', day: '2-digit', month: 'long', year: 'numeric' });
  }
  buildFormatters();

  function t(key, params) {
    let s = STR[lang][key];
    if (s === undefined) s = STR.en[key];
    if (s === undefined) return key;
    if (!params) return s;
    return s.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? params[k] : ''));
  }

  function plural(n, key) {
    const cat = new Intl.PluralRules(LOCALES[lang]).select(n);
    const k = `${key}_${cat}`;
    return t(STR[lang][k] !== undefined ? k : `${key}_other`, { n });
  }

  function applyI18n(root) {
    root = root || document;
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n, el.dataset.n !== undefined ? { n: el.dataset.n } : null);
    });
    root.querySelectorAll('[data-i18n-html]').forEach((el) => {
      el.innerHTML = t(el.dataset.i18nHtml);
    });
    root.querySelectorAll('[data-i18n-attr]').forEach((el) => {
      const params = el.dataset.n !== undefined ? { n: el.dataset.n } : null;
      el.dataset.i18nAttr.split(';').forEach((pair) => {
        const [attr, key] = pair.split(':');
        if (attr && key) el.setAttribute(attr.trim(), t(key.trim(), params));
      });
    });
  }

  const DEFAULT_ICONS = [0, 1, 2, 3];

  const FAN_BLADE = 'M12 10.2C12 6 13 3 16 3c2 0 3 2 2 4-1 2-3 3.2-6 3.2z';
  const ICONS = {
    bulb:  '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/></svg>',
    flame: '<svg viewBox="0 0 24 24"><path d="M12 2.5s5.5 4.5 5.5 10a5.5 5.5 0 0 1-11 0c0-2.2 1-3.7 2.2-4.8.1 2 1 3 2.3 3 0-3-1-5.2 1-8.2z"/></svg>',
    drops: '<svg viewBox="0 0 24 24"><path d="M12 3s6 6.3 6 11a6 6 0 0 1-12 0c0-4.7 6-11 6-11z"/><path d="M9.5 14.5a2.6 2.6 0 0 0 2.5 2.5"/></svg>',
    fan:   `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="1.6"/><path d="${FAN_BLADE}"/><path d="${FAN_BLADE}" transform="rotate(90 12 12)"/><path d="${FAN_BLADE}" transform="rotate(180 12 12)"/><path d="${FAN_BLADE}" transform="rotate(270 12 12)"/></svg>`,
  };
  const ICON_KEYS = ['bulb', 'flame', 'drops', 'fan'];
  const ACCENTS = ['light', 'heat', 'mist', 'air'];
  const PENCIL = '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';

  let ws = null;
  let host = loadHost();
  let reconnectTimer = null;
  let lastMsg = 0;
  let state = null;
  let connState = 'connecting';
  let espClock = null;
  let espDate = '';
  let espTz = '';
  let lastSave = 0;
  let logItems = [];
  const hist = { temp: [], hum: [], lastPush: 0, tMin: null, tMax: null, hMin: null, hMax: null };

  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, '0');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const q = (el, sel) => el.querySelector(sel);

  function loadHost() {
    try { return localStorage.getItem(HOST_KEY) || DEFAULT_HOST; } catch (_) { return DEFAULT_HOST; }
  }
  function saveHost(h) {
    try { localStorage.setItem(HOST_KEY, h); } catch (_) {}
  }
  function cleanHost(v) {
    return v.trim().replace(/^(https?|wss?):\/\//i, '').replace(/\/.*$/, '').replace(/:\d+$/, '');
  }

  function readCache() {
    try { return JSON.parse(localStorage.getItem(CACHE_KEY)) || {}; } catch (_) { return {}; }
  }
  function collectUi() {
    const cards = Array.from($('relays').children);
    return {
      tabs: cards.map((c) => {
        const tab = c.querySelector('.tab[aria-selected="true"]');
        return tab ? tab.dataset.tab : null;
      }),
      timers: cards.map((c) => q(c, '.timer-input').value),
    };
  }
  function saveCache(force) {
    const now = Date.now();
    if (!force && now - lastSave < 2000) return;
    lastSave = now;
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        state,
        log: logItems,
        hist: { temp: hist.temp, hum: hist.hum, tMin: hist.tMin, tMax: hist.tMax, hMin: hist.hMin, hMax: hist.hMax },
        ui: collectUi(),
      }));
    } catch (_) {}
  }

  function fmtDuration(sec) {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  }
  function fmtUptime(sec) {
    const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
    if (d > 0) return `${d} ${t('unit_d')} ${h} ${t('unit_h')}`;
    if (h > 0) return `${h} ${t('unit_h')} ${m} ${t('unit_min')}`;
    return `${m} ${t('unit_min')}`;
  }

  function relayName(i) {
    const r = state && state.relays && state.relays[i];
    return (r && r.name) || t(`def_${i}`);
  }

  function toast(msg, type = 'ok') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    $('toasts').appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 2600);
  }

  function logNode(item) {
    const li = document.createElement('li');
    li.dataset.type = item.type;
    const time = document.createElement('time');
    time.textContent = item.t;
    const dot = document.createElement('span');
    dot.className = 'tick';
    const text = document.createElement('span');
    text.textContent = item.key ? t(item.key, item.args) : (item.msg || '');
    li.append(time, dot, text);
    return li;
  }
  function log(type, key, args) {
    const item = { t: warsawFmt.format(new Date()), type, key, args: args || {} };
    logItems.unshift(item);
    if (logItems.length > LOG_MAX) logItems.length = LOG_MAX;
    const list = $('log');
    list.prepend(logNode(item));
    while (list.children.length > LOG_MAX) list.lastChild.remove();
    updateLogCount();
    saveCache(true);
  }
  function renderLog() {
    const list = $('log');
    list.innerHTML = '';
    logItems.forEach((item) => list.appendChild(logNode(item)));
    updateLogCount();
  }
  function updateLogCount() {
    const n = logItems.length;
    $('log-count').textContent = n ? t('log_count', { n }) : t('log_none');
  }

  function setConn(s) {
    connState = s;
    $('conn-chip').dataset.state = s;
    document.body.classList.toggle('is-offline', s !== 'online');
    const key = s === 'online' ? 'conn_online' : s === 'connecting' ? 'conn_connecting' : (state ? 'conn_offline_cached' : 'conn_offline');
    $('conn-text').textContent = t(key);
    if (s !== 'online') {
      $('esp-rssi').textContent = '—';
      $('rssi-bars').dataset.level = 0;
    }
    $('foot-host').textContent = `ws://${host}:${WS_PORT}`;
  }

  function connect() {
    clearTimeout(reconnectTimer);
    if (ws) { ws.onclose = null; ws.onmessage = null; try { ws.close(); } catch (_) {} }
    setConn('connecting');
    try {
      ws = new WebSocket(`ws://${host}:${WS_PORT}/`);
    } catch (e) {
      setConn('offline');
      scheduleReconnect();
      return;
    }
    ws.onopen = () => {
      lastMsg = Date.now();
      setConn('online');
      log('ok', 'log_connected', { host });
      send({ cmd: 'get' }, true);
    };
    ws.onmessage = (e) => {
      lastMsg = Date.now();
      let msg;
      try { msg = JSON.parse(e.data); } catch (_) { return; }
      if (msg.type === 'state') handleState(msg, false);
      else if (msg.type === 'event') handleEvent(msg);
    };
    ws.onclose = () => {
      const wasOnline = connState === 'online';
      setConn('offline');
      if (wasOnline) log('err', 'log_lost');
      scheduleReconnect();
    };
    ws.onerror = () => {};
  }

  function scheduleReconnect() {
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(connect, RECONNECT_MS);
  }

  function send(obj, silent = false) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(obj));
      return true;
    }
    if (!silent) toast(t('toast_no_link'), 'err');
    return false;
  }

  setInterval(() => {
    if (ws && ws.readyState === WebSocket.OPEN && Date.now() - lastMsg > STALE_MS) {
      try { ws.close(); } catch (_) {}
    }
  }, 2000);

  function updateHeader(s, cached) {
    $('esp-ip').textContent = s.ip || '—';
    if (!cached) {
      $('esp-rssi').textContent = `${s.rssi} ${t('dbm')}`;
      $('rssi-bars').dataset.level = s.rssi > -55 ? 4 : s.rssi > -67 ? 3 : s.rssi > -75 ? 2 : s.rssi > -85 ? 1 : 0;
      $('esp-uptime').textContent = fmtUptime(s.uptime || 0);
    }
    $('tz-name').textContent = s.tz || 'CET / CEST';
  }

  function handleState(s, cached) {
    state = s;
    updateHeader(s, cached);

    if (!cached) {
      if (s.time) {
        const [h, m, sec] = s.time.split(':').map(Number);
        espClock = { secs: h * 3600 + m * 60 + sec, at: Date.now() };
        espDate = s.date || '';
        espTz = s.tz || '';
      } else {
        espClock = null;
      }
    }

    updateClimate(s, cached);
    updateRelays(s);
    updateOverview(s);
    if (!cached) saveCache(false);
  }

  const EVENTS = {
    manual_on:    ['ev_manual_on', 'ok'],
    manual_off:   ['ev_manual_off', 'info'],
    timer_start:  ['ev_timer_start', 'ok'],
    timer_end:    ['ev_timer_end', 'auto'],
    timer_cancel: ['ev_timer_cancel', 'info'],
    sched_on:     ['ev_sched_on', 'auto'],
    sched_off:    ['ev_sched_off', 'auto'],
    sched_set:    ['ev_sched_set', 'ok'],
    mode_manual:  ['ev_mode_manual', 'info'],
    renamed:      ['ev_renamed', 'ok'],
  };

  function handleEvent(e) {
    if (e.code === 'all_on') return log('ok', 'log_all_on');
    if (e.code === 'all_off') return log('info', 'log_all_off');
    if (e.code === 'count') return log('info', 'log_count_set', { n: e.val });
    const ev = EVENTS[e.code];
    if (!ev) return;
    log(ev[1], ev[0], { name: relayName(e.id), v: e.val });
  }

  function tickClock() {
    const clock = $('clock');
    const online = connState === 'online';
    if (espClock && online) {
      const secs = (espClock.secs + Math.floor((Date.now() - espClock.at) / 1000)) % 86400;
      clock.textContent = `${pad(Math.floor(secs / 3600))}:${pad(Math.floor((secs % 3600) / 60))}:${pad(secs % 60)}`;
      clock.classList.remove('approx');
      $('date').textContent = espDate ? `${espDate} · ${t('poland')}${espTz ? ' ' + espTz : ''}` : `${t('poland')} · ${t('warsaw')}`;
    } else {
      clock.textContent = warsawFmt.format(new Date());
      clock.classList.add('approx');
      $('date').textContent = `${warsawDateFmt.format(new Date())} · ${t('warsaw')}`;
    }
  }
  setInterval(tickClock, 1000);

  function spark(el, arr) {
    if (arr.length < 2) { el.innerHTML = ''; return; }
    const min = Math.min(...arr), max = Math.max(...arr), span = max - min || 1;
    const pts = arr.map((v, i) => `${((i / (arr.length - 1)) * 100).toFixed(2)},${(27 - ((v - min) / span) * 24).toFixed(2)}`).join(' ');
    el.innerHTML = `<polyline points="${pts}"/>`;
  }

  function renderRanges() {
    $('temp-range').textContent = hist.tMin === null
      ? t('range', { min: '—', max: '—' })
      : t('range', { min: hist.tMin.toFixed(1), max: hist.tMax.toFixed(1) });
    $('hum-range').textContent = hist.hMin === null
      ? t('range', { min: '—', max: '—' })
      : t('range', { min: Math.round(hist.hMin), max: Math.round(hist.hMax) });
    spark($('temp-spark'), hist.temp);
    spark($('hum-spark'), hist.hum);
  }

  function updateClimate(s, cached) {
    const has = !!s.sensor;
    $('sensor-note').hidden = has;

    if (!has) {
      $('temp-val').textContent = '—';
      $('hum-val').textContent = '—';
      $('temp-bar').style.width = '0';
      $('hum-bar').style.width = '0';
      return;
    }

    $('temp-val').textContent = s.temp.toFixed(1);
    $('hum-val').textContent = Math.round(s.hum);
    $('temp-bar').style.width = `${clamp((s.temp - 10) / 30, 0, 1) * 100}%`;
    $('hum-bar').style.width = `${clamp(s.hum, 0, 100)}%`;

    if (cached) return;

    hist.tMin = hist.tMin === null ? s.temp : Math.min(hist.tMin, s.temp);
    hist.tMax = hist.tMax === null ? s.temp : Math.max(hist.tMax, s.temp);
    hist.hMin = hist.hMin === null ? s.hum : Math.min(hist.hMin, s.hum);
    hist.hMax = hist.hMax === null ? s.hum : Math.max(hist.hMax, s.hum);

    if (Date.now() - hist.lastPush > HISTORY_STEP_MS) {
      hist.lastPush = Date.now();
      hist.temp.push(s.temp);
      hist.hum.push(s.hum);
      if (hist.temp.length > HISTORY_MAX) { hist.temp.shift(); hist.hum.shift(); }
    }
    renderRanges();
  }

  function relayCount(s) {
    return clamp(Number(s.count) || RELAY_COUNT, 1, RELAY_COUNT);
  }

  function applyCount(count) {
    const el = $('relays');
    el.style.setProperty('--cols', count);
    el.style.setProperty('--cols2', Math.min(count, 2));
    $('count-seg').querySelectorAll('[data-count]').forEach((b) => {
      b.setAttribute('aria-pressed', Number(b.dataset.count) === count ? 'true' : 'false');
    });
  }

  function updateOverview(s) {
    const count = relayCount(s);
    const shown = s.relays.slice(0, count);
    const active = shown.filter((r) => r.on).length;
    const auto = shown.filter((r) => r.mode !== 'manual').length;
    $('active-count').textContent = active;
    $('count-label').textContent = t('on_of', { n: count });
    $('auto-count').textContent = plural(auto, 'channels');
  }

  function cardHTML(i) {
    const n = i + 1;
    return `
    <article class="card" data-id="${i}" data-accent="${ACCENTS[DEFAULT_ICONS[i]]}" data-icon="${DEFAULT_ICONS[i]}">
      <div class="card-head">
        <button type="button" class="card-icon" data-action="icon-toggle" data-n="${n}" data-i18n-attr="aria-label:change_icon;title:change_icon_title">${ICONS[ICON_KEYS[DEFAULT_ICONS[i]]]}</button>
        <div class="name-wrap">
          <input class="name-input" type="text" maxlength="24" value="${t(`def_${i}`)}" spellcheck="false" data-n="${n}" data-i18n-attr="aria-label:relay_name_aria">
          <button type="button" class="rename-btn" data-action="rename" data-n="${n}" data-i18n-attr="aria-label:rename_relay;title:rename_title">${PENCIL}</button>
        </div>
        <span class="relay-tag" data-i18n="relay_n" data-n="${n}"></span>
      </div>

      <div class="icon-picker" hidden>
        <span class="pane-label" data-i18n="icon_label"></span>
        <div class="icon-grid">
          ${ICON_KEYS.map((k, idx) => `<button type="button" class="icon-opt" data-action="icon-pick" data-icon="${idx}" aria-pressed="${idx === DEFAULT_ICONS[i]}" data-i18n-attr="aria-label:icon_${idx};title:icon_${idx}">${ICONS[k]}</button>`).join('')}
        </div>
      </div>

      <div class="power">
        <label class="switch">
          <input type="checkbox" class="power-input" data-n="${n}" data-i18n-attr="aria-label:power_aria">
          <span class="track"></span>
        </label>
        <div class="power-text">
          <strong class="state-text" data-i18n="state_off"></strong>
          <span class="mode-text" data-i18n="mode_manual"></span>
        </div>
      </div>

      <div class="countdown" hidden>
        <div class="countdown-top">
          <span data-i18n="remaining"></span><b class="countdown-time">00:00</b>
          <button type="button" class="link-btn" data-action="timer-cancel" data-i18n="cancel"></button>
        </div>
        <div class="bar"><i class="bar-fill"></i></div>
      </div>

      <div class="tabs" role="tablist">
        <button type="button" class="tab" role="tab" data-tab="timer" aria-selected="false"><span data-i18n="tab_timer"></span><span class="tab-dot"></span></button>
        <button type="button" class="tab" role="tab" data-tab="sched" aria-selected="false"><span data-i18n="tab_sched"></span><span class="tab-dot"></span></button>
      </div>

      <div class="pane" data-pane="timer" hidden>
        <span class="pane-label" data-i18n="timer_pane"></span>
        <div class="preset-row">
          <button type="button" class="preset" data-action="timer-preset" data-min="5" data-i18n="preset_5"></button>
          <button type="button" class="preset" data-action="timer-preset" data-min="15" data-i18n="preset_15"></button>
          <button type="button" class="preset" data-action="timer-preset" data-min="30" data-i18n="preset_30"></button>
          <button type="button" class="preset" data-action="timer-preset" data-min="60" data-i18n="preset_60"></button>
          <button type="button" class="preset" data-action="timer-preset" data-min="120" data-i18n="preset_120"></button>
        </div>
        <div class="pane-row">
          <label class="field"><span data-i18n="custom_time"></span><input type="number" class="timer-input" min="1" max="1440" value="10" inputmode="numeric"></label>
          <button type="button" class="btn btn-solid" data-action="timer-start" data-i18n="start"></button>
        </div>
        <p class="pane-hint" data-i18n="timer_hint"></p>
      </div>

      <div class="pane" data-pane="sched" hidden>
        <span class="pane-label" data-i18n="sched_pane"></span>
        <div class="pane-row">
          <label class="field"><span data-i18n="sched_from"></span><input type="time" class="sched-from" value="08:00"></label>
          <label class="field"><span data-i18n="sched_to"></span><input type="time" class="sched-to" value="20:00"></label>
        </div>
        <div class="pane-actions">
          <button type="button" class="btn btn-solid" data-action="sched-apply" data-i18n="apply"></button>
          <button type="button" class="btn btn-ghost" data-action="mode-manual" data-i18n="disable" hidden></button>
        </div>
        <p class="pane-hint" data-i18n="sched_hint"></p>
      </div>
    </article>`;
  }

  function buildCards(ui) {
    $('relays').innerHTML = Array.from({ length: RELAY_COUNT }, (_, i) => cardHTML(i)).join('');
    applyI18n($('relays'));
    if (!ui) return;
    Array.from($('relays').children).forEach((card, i) => {
      const tab = ui.tabs && ui.tabs[i];
      if (tab) {
        q(card, `[data-tab="${tab}"]`).setAttribute('aria-selected', 'true');
        q(card, `[data-pane="${tab}"]`).hidden = false;
      }
      if (ui.timers && ui.timers[i]) q(card, '.timer-input').value = ui.timers[i];
    });
  }

  function cardEl(i) { return $('relays').children[i]; }

  function modeLabel(r) {
    if (r.timer > 0) return t('mode_timer');
    if (r.mode === 'schedule') return `${t('mode_schedule')} ${r.from}–${r.to}`;
    return t('mode_manual');
  }

  function updateRelays(s) {
    const count = relayCount(s);
    applyCount(count);
    s.relays.forEach((r, i) => {
      const card = cardEl(i);
      if (!card) return;

      card.hidden = i >= count;

      const ic = Number.isInteger(r.icon) && r.icon >= 0 && r.icon < ICON_KEYS.length ? r.icon : DEFAULT_ICONS[i];
      if (card.dataset.icon !== String(ic)) {
        card.dataset.icon = String(ic);
        card.dataset.accent = ACCENTS[ic];
        q(card, '.card-icon').innerHTML = ICONS[ICON_KEYS[ic]];
        card.querySelectorAll('.icon-opt').forEach((b) => {
          b.setAttribute('aria-pressed', b.dataset.icon === String(ic) ? 'true' : 'false');
        });
      }

      card.classList.toggle('on', r.on);
      q(card, '.state-text').textContent = r.on ? t('state_on') : t('state_off');
      q(card, '.mode-text').textContent = modeLabel(r);
      q(card, '.power-input').checked = r.on;

      const nameInput = q(card, '.name-input');
      if (document.activeElement !== nameInput) nameInput.value = r.name || t(`def_${i}`);

      const cd = q(card, '.countdown');
      cd.hidden = !(r.timer > 0);
      if (r.timer > 0) {
        q(card, '.countdown-time').textContent = fmtDuration(r.timer);
        q(card, '.bar-fill').style.width = `${clamp(r.timer / (r.timerTotal || r.timer), 0, 1) * 100}%`;
      }

      q(card, '[data-tab="timer"]').classList.toggle('active', r.timer > 0);
      q(card, '[data-tab="sched"]').classList.toggle('active', r.mode === 'schedule');
      q(card, '[data-action="mode-manual"]').hidden = r.mode !== 'schedule';

      if (card.dataset.dirty !== '1') {
        q(card, '.sched-from').value = r.from;
        q(card, '.sched-to').value = r.to;
      }
    });
  }

  function onRelaysClick(e) {
    const card = e.target.closest('.card');
    if (!card) return;
    const id = Number(card.dataset.id);

    const tab = e.target.closest('.tab');
    if (tab) {
      const name = tab.dataset.tab;
      const open = tab.getAttribute('aria-selected') === 'true';
      card.querySelectorAll('.tab').forEach((x) => x.setAttribute('aria-selected', 'false'));
      card.querySelectorAll('.pane').forEach((p) => { p.hidden = true; });
      if (!open) {
        tab.setAttribute('aria-selected', 'true');
        q(card, `[data-pane="${name}"]`).hidden = false;
      }
      saveCache(true);
      return;
    }

    const btn = e.target.closest('[data-action]');
    if (!btn) return;

    switch (btn.dataset.action) {
      case 'icon-toggle': {
        const picker = q(card, '.icon-picker');
        picker.hidden = !picker.hidden;
        break;
      }
      case 'icon-pick':
        send({ cmd: 'icon', id, icon: Number(btn.dataset.icon) });
        q(card, '.icon-picker').hidden = true;
        break;
      case 'rename': {
        const input = q(card, '.name-input');
        input.focus();
        input.select();
        break;
      }
      case 'timer-preset':
        send({ cmd: 'timer', id, min: Number(btn.dataset.min) });
        break;
      case 'timer-start': {
        const min = Math.round(Number(q(card, '.timer-input').value));
        if (!(min >= 1 && min <= 1440)) return toast(t('err_timer_range'), 'err');
        send({ cmd: 'timer', id, min });
        saveCache(true);
        break;
      }
      case 'timer-cancel':
        send({ cmd: 'timer', id, min: 0 });
        break;
      case 'sched-apply': {
        const from = q(card, '.sched-from').value, to = q(card, '.sched-to').value;
        if (!from || !to) return toast(t('err_sched_empty'), 'err');
        if (from === to) return toast(t('err_sched_same'), 'err');
        if (send({ cmd: 'sched', id, from, to })) card.dataset.dirty = '0';
        break;
      }
      case 'mode-manual':
        card.dataset.dirty = '0';
        send({ cmd: 'mode', id, mode: 'manual' });
        break;
    }
  }

  function onRelaysChange(e) {
    const card = e.target.closest('.card');
    if (!card) return;
    const id = Number(card.dataset.id);

    if (e.target.classList.contains('power-input')) {
      const want = e.target.checked;
      if (!send({ cmd: 'set', id, on: want })) e.target.checked = !want;
    } else if (e.target.classList.contains('name-input')) {
      const name = e.target.value.trim();
      if (!send({ cmd: 'name', id, name })) {
        e.target.value = relayName(id);
      } else if (!name) {
        e.target.value = t(`def_${id}`);
      }
    }
  }

  function onRelaysInput(e) {
    const card = e.target.closest('.card');
    if (card && e.target.closest('.pane')) card.dataset.dirty = '1';
  }

  function onRelaysKey(e) {
    if (e.target.classList.contains('name-input')) {
      if (e.key === 'Enter') e.target.blur();
      if (e.key === 'Escape') {
        const id = Number(e.target.closest('.card').dataset.id);
        e.target.value = relayName(id);
        e.target.blur();
      }
    }
  }

  function refreshDynamic() {
    document.documentElement.lang = lang;
    document.title = t('doc_title');
    $('log').dataset.empty = t('log_empty');
    $('lang-switch').querySelectorAll('[data-lang]').forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.lang === lang ? 'true' : 'false');
    });

    setConn(connState);
    renderLog();
    renderRanges();

    if (state) {
      updateHeader(state, connState !== 'online');
      updateClimate(state, true);
      updateRelays(state);
      updateOverview(state);
    } else {
      $('count-label').textContent = t('on_of', { n: RELAY_COUNT });
      $('auto-count').textContent = plural(0, 'channels');
      Array.from($('relays').children).forEach((card, i) => {
        const input = q(card, '.name-input');
        if (document.activeElement !== input) input.value = t(`def_${i}`);
      });
    }
    tickClock();
  }

  function setLang(next) {
    if (!LANGS.includes(next)) return;
    lang = next;
    try { localStorage.setItem(LANG_KEY, lang); } catch (_) {}
    buildFormatters();
    applyI18n();
    refreshDynamic();
  }

  function initSettings() {
    const dlg = $('settings');
    const input = $('host-input');

    $('btn-settings').addEventListener('click', () => {
      input.value = host;
      dlg.showModal();
      input.select();
    });
    $('btn-host-cancel').addEventListener('click', () => dlg.close());
    $('btn-host-reset').addEventListener('click', () => { input.value = DEFAULT_HOST; });
    $('settings-form').addEventListener('submit', () => {
      const v = cleanHost(input.value);
      if (!v) return;
      host = v;
      saveHost(v);
      log('info', 'log_host', { host: v });
      connect();
    });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  }

  function init() {
    const cache = readCache();

    buildCards(cache.ui);
    applyI18n();

    if (Array.isArray(cache.log)) logItems = cache.log.slice(0, LOG_MAX);

    if (cache.hist) {
      ['temp', 'hum'].forEach((k) => { if (Array.isArray(cache.hist[k])) hist[k] = cache.hist[k]; });
      ['tMin', 'tMax', 'hMin', 'hMax'].forEach((k) => { if (typeof cache.hist[k] === 'number') hist[k] = cache.hist[k]; });
    }

    if (cache.state && Array.isArray(cache.state.relays)) state = cache.state;

    refreshDynamic();

    const relays = $('relays');
    relays.addEventListener('click', onRelaysClick);
    relays.addEventListener('change', onRelaysChange);
    relays.addEventListener('input', onRelaysInput);
    relays.addEventListener('keydown', onRelaysKey);

    $('lang-switch').addEventListener('click', (e) => {
      const b = e.target.closest('[data-lang]');
      if (b) setLang(b.dataset.lang);
    });

    $('count-seg').addEventListener('click', (e) => {
      const b = e.target.closest('[data-count]');
      if (!b) return;
      const n = Number(b.dataset.count);
      const cur = state ? relayCount(state) : RELAY_COUNT;
      if (n === cur) return;
      if (state && n < cur && state.relays.slice(n, cur).some((r) => r.on)) {
        if (!confirm(t('confirm_hide'))) return;
      }
      send({ cmd: 'count', n });
    });

    $('btn-all-on').addEventListener('click', () => send({ cmd: 'all', on: true }));
    $('btn-all-off').addEventListener('click', () => send({ cmd: 'all', on: false }));
    $('btn-clear-log').addEventListener('click', () => { logItems = []; renderLog(); saveCache(true); });

    window.addEventListener('pagehide', () => saveCache(true));
    document.addEventListener('visibilitychange', () => { if (document.hidden) saveCache(true); });

    initSettings();
    connect();
  }

  window.addEventListener('DOMContentLoaded', init);
})();
