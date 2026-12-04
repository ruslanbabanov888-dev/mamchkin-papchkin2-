(() => {
  'use strict';

  const STORAGE_KEY = 'mp2_language_v1';
  const DEFAULT_LANGUAGE = 'ru';
  const SUPPORTED_LANGUAGES = Object.freeze(['ru', 'en']);

  const messages = {
    ru: {
      'app.name': 'Мамчкин и Папчкин',
      'language.title': 'Язык приложения',
      'language.ru': 'Русский',
      'language.en': 'Английский',
      'language.note': 'Перевод остальных экранов подключается постепенно.',
      'common.save': 'Сохранить',
      'common.cancel': 'Отмена',
      'common.back': 'Назад',
      'home.kicker': "Семейная игра · приключения начинаются дома",
      'home.brand': "ИСТОРИЯ ВАШЕЙ СЕМЬИ",
      'home.continue': "Продолжить игру",
      'home.start': "Начать приключение",
      'home.progressSaved': "Ваш прогресс сохранён · Можно продолжить в любой момент",
      'home.chooseMode': "Выбери свой режим",
      'home.progressSeparate': "Прогресс каждого режима хранится отдельно. Переключение между играми не смешивает очки и карточки.",
      'home.notesQuestion': "ЧТО У ВАС ПРОИЗОШЛО СЕГОДНЯ?",
      'home.notesTitle': "Заметки",
      'home.notesBody': "Сохраняйте важные события, забавные моменты и маленькие достижения.",
      'home.notesOpen': "Открыть заметки",
      'home.baseDeckAlt': "Рубашка основной колоды",
      'home.scoreCare': "очков · Забота: {count}",
      'home.waitingTitle': "Режим ожидания",
      'home.waitingSubtitle': "Пролог для будущих родителей",
      'home.teamTitle': "Командный режим",
      'home.teamSubtitle': "Вся банда в деле",
      'home.secretTitle': "Секретный уровень",
      'home.secretSubtitle': "Только для двоих после отбоя",
      'home.memoryTitle': "Режим сохранения",
      'home.memorySubtitle': "40 маленьких историй",
      'status.inGame': "В игре",
      'status.notStarted': "Не начата",
      'status.completed': "Завершено",
      'status.inProgress': "В процессе",
      'status.continue': "Продолжить",
      'status.open': "Открыть",
      'home.expired': "Просрочено билетов: {count}",
      'home.openTickets': "Открыть билеты",
      'home.latestAchievement': "Последнее достижение",
      'home.firstAchievement': "Твоё первое достижение ещё впереди!",
      'nav.home': "Главная",
      'nav.decks': "Колоды",
      'nav.tickets': "Билеты",
      'nav.history': "История",
      'nav.rules': "Правила",
      'game.deck.challenge': "Испытания",
      'game.deck.reward': "Награды",
      'game.deck.care': "Забота",
      'game.challenge': "Испытание",
      'game.care': "Забота",
      'game.reward': "Награда",
      'game.playerTurn': "Исполнитель: {name}",
      'game.choosePlayer': "Кто исполняет испытание?",
      'game.home': "На главную",
      'game.success': "Успех! +1 очко",
      'game.fail': "Неудача — время заботы",
      'game.hint': "Подсказка",
      'game.nextCard': "Следующая карта",
      'game.takeCard': "Взять карту",
      'game.timer.wait': "ОЖИДАНИЕ ЗАПУСКА",
      'game.timer.running': "ТАЙМЕР ЗАПУЩЕН",
      'game.timer.done': "ВРЕМЯ ВЫШЛО",
      'game.timer.start': "ЗАПУСТИТЬ ТАЙМЕР",
      'game.result.success': "✓ Успех",
      'game.result.fail': "✕ Неудача",
      'game.skip': "Пропустить без штрафа",
      'game.replace': "Заменить карту",
      'game.childComfort': "Ребёнку некомфортно или нужен уход? Пропустите без штрафа.",
      'game.hint.goal': "ЦЕЛЬ",
      'game.hint.how': "КАК ВЫПОЛНЯТЬ",
      'game.hint.success': "УСЛОВИЯ УСПЕХА",
      'game.hint.bonus': "БОНУС",
      'game.hint.important': "ВАЖНО",
      'game.hint.do': "ЧТО СДЕЛАТЬ",
      'game.hint.when': "КОГДА",
      'game.hint.ready': "КАК ПОНЯТЬ, ЧТО ГОТОВО",
      'game.hint.cancel': "МОЖНО ЛИ ОТМЕНИТЬ",
      'game.hint.perk': "ПРЕИМУЩЕСТВО",
      'game.hint.apply': "КАК ПРИМЕНИТЬ",
      'game.close': "Закрыть",
      'game.timer.expiredToast': "Время вышло. Выберите результат вручную.",
      'game.timer.startFirst': "Сначала запустите таймер"
    },
    en: {
      'app.name': 'Mamchkin & Papchkin',
      'language.title': 'App language',
      'language.ru': 'Russian',
      'language.en': 'English',
      'language.note': 'Translations for the remaining screens are being added gradually.',
      'common.save': 'Save',
      'common.cancel': 'Cancel',
      'common.back': 'Back',
      'home.kicker': "A family game · adventures begin at home",
      'home.brand': "YOUR FAMILY STORY",
      'home.continue': "Continue game",
      'home.start': "Start the adventure",
      'home.progressSaved': "Your progress is saved · Come back and continue anytime",
      'home.chooseMode': "Choose your mode",
      'home.progressSeparate': "Each mode keeps its own progress. Switching games never mixes scores or cards.",
      'home.notesQuestion': "WHAT HAPPENED TODAY?",
      'home.notesTitle': "Notes",
      'home.notesBody': "Save important events, funny moments and little milestones.",
      'home.notesOpen': "Open notes",
      'home.baseDeckAlt': "Base deck card back",
      'home.scoreCare': "points · Care: {count}",
      'home.waitingTitle': "The Waiting Mode",
      'home.waitingSubtitle': "A prologue for expectant parents",
      'home.teamTitle': "Team Mode",
      'home.teamSubtitle': "The whole crew joins in",
      'home.secretTitle': "Secret Level",
      'home.secretSubtitle': "Just the two of you after bedtime",
      'home.memoryTitle': "Memory Mode",
      'home.memorySubtitle': "40 little stories",
      'status.inGame': "In progress",
      'status.notStarted': "Not started",
      'status.completed': "Completed",
      'status.inProgress': "In progress",
      'status.continue': "Continue",
      'status.open': "Open",
      'home.expired': "Expired passes: {count}",
      'home.openTickets': "Open passes",
      'home.latestAchievement': "Latest achievement",
      'home.firstAchievement': "Your first achievement is still ahead!",
      'nav.home': "Home",
      'nav.decks': "Decks",
      'nav.tickets': "Passes",
      'nav.history': "History",
      'nav.rules': "Rules",
      'game.deck.challenge': "Challenges",
      'game.deck.reward': "Rewards",
      'game.deck.care': "Care",
      'game.challenge': "Challenge",
      'game.care': "Care",
      'game.reward': "Reward",
      'game.playerTurn': "Player: {name}",
      'game.choosePlayer': "Who will take the challenge?",
      'game.home': "Home",
      'game.success': "Success! +1 point",
      'game.fail': "Not quite — time for care",
      'game.hint': "Hint",
      'game.nextCard': "Next card",
      'game.takeCard': "Draw card",
      'game.timer.wait': "READY TO START",
      'game.timer.running': "TIMER RUNNING",
      'game.timer.done': "TIME IS UP",
      'game.timer.start': "START TIMER",
      'game.result.success': "✓ Success",
      'game.result.fail': "✕ Not quite",
      'game.skip': "Skip without penalty",
      'game.replace': "Replace card",
      'game.childComfort': "Is the baby uncomfortable or in need of care? Skip without penalty.",
      'game.hint.goal': "GOAL",
      'game.hint.how': "HOW TO DO IT",
      'game.hint.success': "SUCCESS CRITERIA",
      'game.hint.bonus': "BONUS",
      'game.hint.important': "IMPORTANT",
      'game.hint.do': "WHAT TO DO",
      'game.hint.when': "WHEN",
      'game.hint.ready': "HOW TO COMPLETE",
      'game.hint.cancel': "CAN IT BE CANCELLED",
      'game.hint.perk': "PERK",
      'game.hint.apply': "HOW TO USE",
      'game.close': "Close",
      'game.timer.expiredToast': "Time is up. Choose the result manually.",
      'game.timer.startFirst': "Start the timer first"
    }
  };

  function normalizeLanguage(value) {
    if (typeof value !== 'string') return null;
    const normalized = value.trim().toLowerCase().split(/[-_]/)[0];
    return SUPPORTED_LANGUAGES.includes(normalized) ? normalized : null;
  }

  function readSavedLanguage() {
    try {
      return normalizeLanguage(window.localStorage.getItem(STORAGE_KEY));
    } catch (_) {
      return null;
    }
  }

  let currentLanguage = readSavedLanguage() || DEFAULT_LANGUAGE;
  try {
    if (window.document && window.document.documentElement) window.document.documentElement.lang = currentLanguage;
  } catch (_) {
    // The runtime can also be used in non-document test environments.
  }

  function interpolate(template, values) {
    if (!values || typeof values !== 'object') return template;
    return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) =>
      Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match
    );
  }

  function translate(key, values) {
    const id = String(key);
    const selected = messages[currentLanguage] || {};
    const fallback = messages[DEFAULT_LANGUAGE] || {};
    const template = Object.prototype.hasOwnProperty.call(selected, id)
      ? selected[id]
      : Object.prototype.hasOwnProperty.call(fallback, id)
        ? fallback[id]
        : id;
    return interpolate(String(template), values);
  }

  function setLanguage(value) {
    const next = normalizeLanguage(value);
    if (!next) return false;

    currentLanguage = next;
    try {
      if (window.document && window.document.documentElement) window.document.documentElement.lang = currentLanguage;
    } catch (_) {
      // The language preference remains valid even if the document is unavailable.
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch (_) {
      // The app remains usable if browser storage is unavailable.
    }

    try {
      if (typeof window.dispatchEvent === 'function' && typeof window.CustomEvent === 'function') {
        window.dispatchEvent(new window.CustomEvent('mp2:languagechange', {
          detail: { language: currentLanguage }
        }));
      }
    } catch (_) {
      // Language state is still updated even if event dispatch is unavailable.
    }
    return true;
  }

  function addMessages(language, additions) {
    const normalized = normalizeLanguage(language);
    if (!normalized || !additions || typeof additions !== 'object' || Array.isArray(additions)) {
      return false;
    }
    Object.assign(messages[normalized], additions);
    return true;
  }

  function hasTranslation(key, language = currentLanguage) {
    const normalized = normalizeLanguage(language);
    return !!normalized && Object.prototype.hasOwnProperty.call(messages[normalized], String(key));
  }

  window.MPI18n = Object.freeze({
    storageKey: STORAGE_KEY,
    defaultLanguage: DEFAULT_LANGUAGE,
    getLanguage: () => currentLanguage,
    getSupportedLanguages: () => [...SUPPORTED_LANGUAGES],
    setLanguage,
    t: translate,
    addMessages,
    hasTranslation
  });
})();
