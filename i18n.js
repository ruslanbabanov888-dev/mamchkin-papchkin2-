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
      'resume.title': "Босс вернулся!",
      'resume.message': "Мы сохранили твою игру. Продолжаем с того места, где остановились?",
      'resume.continue': "Продолжить игру",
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
      'game.timer.startFirst': "Сначала запустите таймер",
      'game.timer.startNote': "Результат можно выбрать после запуска таймера.",
      'game.mic.on': "Микрофон включён, аудио не записывается.",
      'game.mic.off': "Микрофон не включён — результат выбирается вручную.",
      'game.mic.heard': "голос слышен",
      'game.mic.silence': "тишина",
      'game.mic.duration': "голос: {seconds} с",
      'game.mic.unavailable': "Микрофон недоступен — выберите результат вручную.",
      'game.mic.unavailableToast': "Микрофон недоступен — результат выбирается вручную."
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
      'home.memoryTitle': "Mamchkin & Papchkin: Family Archive",
      'home.memorySubtitle': "Family Rituals & Keepsakes",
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
      'resume.title': "The Boss is back!",
      'resume.message': "Your game has been saved. Would you like to pick up where you left off?",
      'resume.continue': "Continue game",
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
      'game.timer.startFirst': "Start the timer first",
      'game.timer.startNote': "You can choose the result once the timer has started.",
      'game.mic.on': "Microphone on; audio is not recorded.",
      'game.mic.off': "Microphone is off; choose the result manually.",
      'game.mic.heard': "Voice detected",
      'game.mic.silence': "Silence",
      'game.mic.duration': "Voice: {seconds}s",
      'game.mic.unavailable': "Microphone unavailable — choose the result manually.",
      'game.mic.unavailableToast': "Microphone unavailable — choose the result manually."
    }
  };


  Object.assign(messages.ru, {
    'history.title': 'История игры',
    'history.empty': 'Пока нет событий. Сыграйте первый раунд — здесь появится история вашей игры.',
    'triumph.title': 'Триумфы',
    'triumph.empty': 'Ваш первый триумф ещё впереди. Начните игру и собирайте достижения вместе.',
    'triumph.earned': 'Получено',
    'triumph.locked': 'Ещё впереди',
    'triumph.progress': 'Прогресс',
    'triumph.first.title': 'Первый триумф',
    'triumph.first.desc': 'Завершите первое испытание успешно.',
    'triumph.coffee.title': 'Кофейный магнат',
    'triumph.coffee.desc': 'Выполните пять наград «Кофе в постель».',
    'triumph.immunity.title': 'Мастер иммунитета',
    'triumph.immunity.desc': 'Трижды примените способность, чтобы отменить подходящий билет заботы.',
    'triumph.super.title': 'Супер-родитель',
    'triumph.super.desc': 'Наберите 20 успешных испытаний.',
    'rules.title': 'Правила игры',
    'rules.setup.title': 'Начало и ход игры',
    'rules.setup.body': 'Играют два родителя. По очереди выбирайте исполнителя и открывайте карту испытания. Один раунд — два хода: по одному для каждого игрока.',
    'rules.timer.title': 'Таймер и результат',
    'rules.timer.body': 'Если у испытания есть время, запускайте таймер вручную. Окончание времени само по себе не определяет результат: игроки вместе решают, выполнено ли условие.',
    'rules.success.title': 'Успех: очко и награда',
    'rules.success.body': 'За успешное испытание игрок получает 1 очко и карту награды. Некоторые награды действуют сразу, остальные сохраняются в разделе «Билеты → Награды».',
    'rules.care.title': 'Если испытание не удалось',
    'rules.care.body': 'При неудаче игрок получает карту заботы. Она появляется в разделе «Билеты → Задания». Срок выполнения можно настроить от 1 до 14 дней.',
    'rules.passes.title': 'Билеты и выполнение',
    'rules.passes.body': 'В разделе «Билеты» следите за наградами, заданиями и особыми способностями. Когда обязательство выполнено или награда использована, отметьте это в карточке билета.',
    'rules.compensation.title': 'Компенсация',
    'rules.compensation.body': 'Вместо выполнения задания игрок может предложить компенсацию. Партнёр сам принимает или отклоняет предложение. За компенсацию дополнительные очки не начисляются.',
    'rules.abilities.title': 'Особые способности',
    'rules.abilities.body': 'Способность может отменить только подходящий активный билет заботы. Для «Ночной иммунитет» подходят только задания с отметкой «Ночной уход». Срочный уход и меры безопасности отменить нельзя.',
    'rules.skip.title': 'Пропуск и замена карты',
    'rules.skip.body': 'Любое испытание можно пропустить без штрафа. Одну карту можно заменить один раз за раунд. После замены вернуться к прежней карте нельзя.',
    'rules.safety.title': 'Комфорт и безопасность',
    'rules.safety.body': 'Комфорт ребёнка и безопасность семьи важнее игры. Если ребёнку нужен уход или он устал, остановитесь или пропустите карту без штрафа. Объятия, поцелуи, массаж и любые прикосновения — только по взаимному согласию.'
  });
  Object.assign(messages.en, {
    'history.title': 'Game History',
    'history.empty': 'No events yet. Play your first round and your game story will appear here.',
    'triumph.title': 'Triumphs',
    'triumph.empty': 'Your first triumph is still ahead. Start playing and collect achievements together.',
    'triumph.earned': 'Earned',
    'triumph.locked': 'Still to come',
    'triumph.progress': 'Progress',
    'triumph.first.title': 'First Triumph',
    'triumph.first.desc': 'Successfully complete your first challenge.',
    'triumph.coffee.title': 'Coffee Connoisseur',
    'triumph.coffee.desc': 'Complete five “Coffee Delivery” rewards.',
    'triumph.immunity.title': 'Master of Immunity',
    'triumph.immunity.desc': 'Use an ability three times to cancel an eligible care pass.',
    'triumph.super.title': 'Super Parent',
    'triumph.super.desc': 'Reach 20 successful challenges.',
    'rules.title': 'How to Play',
    'rules.setup.title': 'Getting Started & Turns',
    'rules.setup.body': 'The game is for two parents. Take turns choosing who performs the challenge and drawing a challenge card. One round consists of two turns—one for each player.',
    'rules.timer.title': 'Timer & Results',
    'rules.timer.body': 'If a challenge has a time limit, start the timer manually. The timer never decides the outcome: both players decide whether the success condition was met.',
    'rules.success.title': 'Success: Point & Reward',
    'rules.success.body': 'A successful challenge earns the active player 1 point and a reward card. Some rewards take effect immediately; others are saved under “Passes → Rewards”.',
    'rules.care.title': 'If a Challenge Is Not Completed',
    'rules.care.body': 'If the challenge is not completed, the active player receives a care card. It appears under “Passes → Tasks”. Its due period can be set from 1 to 14 days.',
    'rules.passes.title': 'Passes & Completion',
    'rules.passes.body': 'Use the Passes section to track rewards, care tasks, and special abilities. Mark a task as done or a reward as used on its pass card.',
    'rules.compensation.title': 'Making It Up',
    'rules.compensation.body': 'Instead of completing a care task, the responsible player may offer compensation. Their partner decides whether to accept or decline. Compensation does not award extra points.',
    'rules.abilities.title': 'Special Abilities',
    'rules.abilities.body': 'An ability can cancel only an eligible active care pass. “Night Shift Immunity” applies only to tasks tagged “Night Care”. Urgent care and safety measures can never be cancelled.',
    'rules.skip.title': 'Skip or Replace a Card',
    'rules.skip.body': 'You may skip any challenge without a penalty. You may replace one card once per round. After replacing it, you cannot return to the original card.',
    'rules.safety.title': 'Comfort & Safety First',
    'rules.safety.body': 'Your baby’s comfort and your family’s safety always come before the game. Stop or skip without penalty if your baby needs care or becomes tired. Hugs, kisses, massage, and all other touch require mutual consent.'
  });

  // Natural English localization for the complete 70-card base deck and its challenge hints.
  const baseContentMessages = {
  "card.1.title": "Mirror, Mirror",
  "card.1.description": "Copy your baby's facial expressions, movements, or sounds for 60 seconds. Bonus: a smile.",
  "card.2.title": "The Boss's Assistant",
  "card.2.description": "Offer an open palm and wait for 30 seconds. Don't grab or guide your baby's hand.",
  "card.3.title": "Tiny Dance Party",
  "card.3.description": "Do a gentle dance for 30 seconds. Bonus: the Boss watches or joins in.",
  "card.4.title": "Operation: Smile",
  "card.4.description": "Try to spark a smile with your voice and facial expressions—no toys, 60 seconds.",
  "card.5.title": "Echo Champion",
  "card.5.description": "Repeat your baby's sound three times. Bonus: a little reply.",
  "card.6.title": "Tiptoe & Freeze",
  "card.6.description": "Take five tiptoe steps, then hold a silly pose for 10 seconds.",
  "card.7.title": "A Look, A Smile",
  "card.7.description": "Invite your baby's attention with a smile; interest for a total of 30 seconds. Never force eye contact.",
  "card.8.title": "Tower of Power",
  "card.8.description": "Build a tower of at least three soft blocks. The Boss may knock it down—that's a bonus.",
  "card.9.title": "Silly Face-Off",
  "card.9.description": "Make three silly faces, holding each for five seconds.",
  "card.10.title": "The Gentle Rattle",
  "card.10.description": "Use a safe crinkle toy. No loud or unsafe objects.",
  "card.11.title": "The Boss Chooses",
  "card.11.description": "Offer two familiar toys and predict which one will catch your baby's interest.",
  "card.12.title": "Follow That Toy",
  "card.12.description": "Move a toy slowly; your baby follows it for at least 20 seconds within 45 seconds.",
  "card.13.title": "Parent Instinct",
  "card.13.description": "Predict your baby's next move within 60 seconds.",
  "card.14.title": "Peekaboo, Side to Side",
  "card.14.description": "Pop into view gently from the left or right and invite three signs of interest.",
  "card.15.title": "Pat-a-Cake Time",
  "card.15.description": "Play a gentle hand game with a song, only if your baby is comfortable.",
  "card.16.title": "A Tale of the Boss",
  "card.16.description": "Tell a three-part mini story with your baby as the hero: beginning, adventure, and ending.",
  "card.17.title": "Name That Thing",
  "card.17.description": "Point to and name 10 things in the room.",
  "card.18.title": "Little Sound Detective",
  "card.18.description": "Call softly from the left and right while out of sight. No shouting.",
  "card.19.title": "Now You See It!",
  "card.19.description": "Cover a toy with a light cloth, then reveal it. Never cover your baby's face.",
  "card.20.title": "The Toy Commercial",
  "card.20.description": "Pitch a toy as the greatest invention ever in 30 seconds—without laughing.",
  "card.21.title": "The Boss’s Big Song Contest",
  "card.21.description": "Sing a lullaby for 30 seconds. The mic detects voice activity only; no audio is recorded. Choose the result yourself.",
  "card.22.title": "The Boss's Sports Commentator",
  "card.22.description": "Narrate everything your baby does like a sports commentator.",
  "card.23.title": "Portrait of the Boss",
  "card.23.description": "Draw the Boss on paper in 60 seconds. No photos or hints!",
  "card.24.title": "The Quiet Orchestra",
  "card.24.description": "Play three gentle rhythms: on a pillow, a soft toy, and folded fabric. Keep it quiet.",
  "card.25.title": "The Boss's Official Profile",
  "card.25.description": "Without hints, name five facts about your baby: favorite toy, song, what makes them laugh, how they fall asleep, and how they show joy.",
  "card.26.title": "Texture Explorer",
  "card.26.description": "Let your baby feel three safe textures on their palm or foot.",
  "card.27.title": "Double the Fun",
  "card.27.description": "Get your baby's attention with two familiar toys in 45 seconds.",
  "card.28.title": "Giggle Mission",
  "card.28.description": "Try to spark a laugh or happy squeal in 60 seconds. No tickling or startling.",
  "card.29.title": "Mood Detective",
  "card.29.description": "Read your baby's cues: curious, tired, or ready for a break. This is not a diagnosis.",
  "card.30.title": "Gentle Landing",
  "card.30.description": "Place a soft toy near your baby's hand and wait 40 seconds. Your baby must be awake and supervised.",
  "card.31.title": "Backup Outfit",
  "card.31.description": "Prepare clean clothes; if they're already ready, check the spare set in the bag.",
  "card.32.title": "Night Shift Encore",
  "card.32.description": "Take the next agreed night-time task. Never delay urgent care.",
  "card.33.title": "Tummy Trouble? Gentle Bicycle",
  "card.33.description": "Try gentle bicycle-leg movements only if appropriate. Stop if your baby seems uncomfortable.",
  "card.34.title": "Early-Bird Shift",
  "card.34.description": "Get up 30 minutes before your partner, if your family's routine allows.",
  "card.35.title": "Silent Mode",
  "card.35.description": "Communicate only with gestures during the next game round. Game time only—not during baby care.",
  "card.36.title": "Coffee Delivery",
  "card.36.description": "Make your partner a hot drink and keep it well away from the baby.",
  "card.37.title": "Toy Tax",
  "card.37.description": "Give your partner one point. If you have no points, no debt is created.",
  "card.38.title": "Lullaby on Repeat",
  "card.38.description": "Sing or soothe for 5–10 minutes while your partner rests. You don't have to get the baby to sleep.",
  "card.39.title": "After-Dinner Dish Duty",
  "card.39.description": "Wash the dishes after dinner. If they're already done, tackle one small kitchen task.",
  "card.40.title": "Supply Check",
  "card.40.description": "Check diapers and wipes, then restock within 24 hours.",
  "card.41.title": "Diaper Duty: Next Three",
  "card.41.description": "Take the next three diaper changes that you would normally share. Never delay a needed change.",
  "card.42.title": "Quick Clean-Up",
  "card.42.description": "Tidy one small play area.",
  "card.43.title": "The Porridge Patrol",
  "card.43.description": "Clean the high chair and the surface after the meal.",
  "card.44.title": "Blanket Express",
  "card.44.description": "Bring your partner a blanket if they ask, without disturbing their rest.",
  "card.45.title": "Laundry Mission",
  "card.45.description": "Run a load of baby laundry today.",
  "card.46.title": "The Ironing Boss",
  "card.46.description": "Iron three needed items—or prepare three outfits for tomorrow.",
  "card.47.title": "Parrot Mode",
  "card.47.description": "Speak only in cartoon quotes for two game rounds. Not during baby care.",
  "card.48.title": "Toy-pocalypse Cleanup",
  "card.48.description": "Put away the toys in one play area.",
  "card.49.title": "Bedtime Routine",
  "card.49.description": "Do the usual bedtime routine. Completing the routine counts; the baby doesn't have to fall asleep.",
  "card.50.title": "The Pacifier Clause",
  "card.50.description": "Your next reward loses one chosen effect.",
  "card.51.title": "Night Shift Immunity",
  "card.51.description": "Cancel a care ticket marked “Night Care” only.",
  "card.52.title": "One Hour of Quiet",
  "card.52.description": "Enjoy one hour without ordinary household chores, by agreement. The baby's needs come first.",
  "card.53.title": "Official Coffee Break",
  "card.53.description": "Your partner makes you a hot drink.",
  "card.54.title": "Dinner, Sorted",
  "card.54.description": "Choose dinner within the budget and everyone's dietary needs.",
  "card.55.title": "Shoulder Reset",
  "card.55.description": "Enjoy up to 15 minutes of shoulder or neck massage, with consent.",
  "card.56.title": "Remote Control Royalty",
  "card.56.description": "Choose the movie, show, or music for the evening.",
  "card.57.title": "Happy Feet Pass",
  "card.57.description": "Enjoy up to 15 minutes of foot massage, with consent.",
  "card.58.title": "Dish Duty Pass",
  "card.58.description": "Your partner does the dishes after one dinner.",
  "card.59.title": "Hug Coupon",
  "card.59.description": "You may ask for a hug. Consent is required.",
  "card.60.title": "Gentle Immunity",
  "card.60.description": "Cancel one future care card. Safety and urgent care are never cancelled.",
  "card.61.title": "Quiet Time for Two",
  "card.61.description": "Take 10 minutes to rest together. Baby care comes first.",
  "card.62.title": "Sweet Treat Bonus",
  "card.62.description": "Enjoy a favorite sweet or snack, taking dietary needs into account.",
  "card.63.title": "Royal Breakfast",
  "card.63.description": "Enjoy breakfast together next weekend, taking dietary needs into account.",
  "card.64.title": "The Right to Recharge",
  "card.64.description": "Your partner takes agreed tasks for 30 minutes so you can rest.",
  "card.65.title": "Two Hours of Me Time",
  "card.65.description": "Enjoy two hours of personal time within seven days, by agreement.",
  "card.66.title": "The Boss's Personal Assistant",
  "card.66.description": "Your partner takes one reasonable household task off your hands.",
  "card.67.title": "Golden Veto",
  "card.67.description": "Cancel one eligible active care or penalty ticket. Urgent care is never cancelled.",
  "card.68.title": "+2 Points",
  "card.68.description": "Add two points once.",
  "card.69.title": "Pick the Fun",
  "card.69.description": "Choose the evening activity after essential tasks are taken care of.",
  "card.70.title": "Super Parent",
  "card.70.description": "Draw two rewards, keep one, and return the other to the deck. No reward chains.",
  "hint.card.1": "Sit facing your baby at a comfortable distance. Copy their expressions and sounds without interrupting.|Your baby notices the imitation (a look, smile, or sound) within 60 seconds.|A smile from the Boss.",
  "hint.card.2": "Offer an open palm at your baby's hand level and wait. Do not guide their hand.|Your baby touches your palm within 30 seconds.|",
  "hint.card.3": "Sway gently, sing softly, or clap to show a movement.|Your baby watches or moves for 30 seconds.|Your baby copies a movement.",
  "hint.card.4": "Use your voice and facial expressions to invite attention—no toys.|Your baby smiles within 60 seconds.|",
  "hint.card.5": "Repeat your baby's sound three times, leaving a pause each time.|All three repeats are done within 30 seconds.|Your baby replies with a sound.",
  "hint.card.6": "Take five tiptoe steps, then freeze in a silly pose for 10 seconds.|Complete the steps and hold the pose for 10 seconds within 15 seconds.|",
  "hint.card.7": "Invite attention with a smile from a comfortable distance. Never force eye contact.|Your baby looks toward you for a total of 30 seconds.|",
  "hint.card.8": "Build a tower of at least three soft blocks near your baby. Invite them to join in, without pressure.|A tower of three or more blocks is built within 40 seconds.|The Boss knocks it down or reaches for it. No extra points are awarded in this version.",
  "hint.card.9": "Make three silly faces, holding each for five seconds.|All three faces are done within 15 seconds.|Your baby reacts.",
  "hint.card.10": "Use a safe crinkle toy to invite attention. Keep the sound gentle.|Your baby shows interest (a look or turn) within 30 seconds.|",
  "hint.card.11": "Offer two familiar toys and secretly choose which one you think your baby will prefer. Don't make them choose.|Your baby's choice matches your prediction within 30 seconds.|",
  "hint.card.12": "Move a toy slowly from side to side in front of your baby.|Your baby follows it for at least 20 of the 45 seconds.|",
  "hint.card.13": "Predict your baby's next action before it happens.|Your prediction comes true within 60 seconds.|",
  "hint.card.14": "Gently appear from the left and right to invite your baby's attention.|Get three signs of interest within 45 seconds.|",
  "hint.card.15": "Play a gentle hand game with a song, only if your baby is comfortable.|Your baby shows interest within 30 seconds.|",
  "hint.card.16": "Tell a calm three-part story: beginning, adventure, and ending. Your baby is the hero.|Finish all three parts within 45 seconds, with your baby staying comfortable.|",
  "hint.card.17": "Point to things in the room and name them calmly, one by one.|Name 10 things within 30 seconds; your baby looks at some of them.|",
  "hint.card.18": "Softly call your baby from the left and right while out of sight. Don't shout.|Your baby turns toward your voice within 30 seconds.|",
  "hint.card.19": "Cover a toy with a light cloth, then reveal it. Never cover your baby's face.|Your baby shows interest in the trick within 30 seconds.|",
  "hint.card.20": "Present a toy as an amazing invention—and keep a straight face.|Finish within 30 seconds without laughing.|",
  "hint.card.21": "Tap Start Timer and sing a calm lullaby. The microphone detects voice activity; it does not record audio.|You choose the result manually.|If the Boss falls asleep: that's a win!",
  "hint.card.22": "Calmly comment on what your baby does, like a sports reporter.|Say at least three lines within 45 seconds; your baby turns toward your voice at least once.|",
  "hint.card.23": "Draw your baby on paper. No photos, pre-made images, or hints from the other parent.|Finish the drawing with at least three recognizable features.|The other parent recognizes the Boss. No extra points are awarded in this version.",
  "hint.card.24": "Play three gentle rhythms for about 10 seconds each: on a pillow, a soft toy, and folded fabric. Keep it quiet; no hard objects.|Play all three rhythms within 40 seconds; your baby listens or looks at least once.|The Boss copies the rhythm with a hand or foot. No extra points are awarded in this version.",
  "hint.card.25": "Without hints, name five facts about your baby: favorite toy, favorite song, what makes them laugh, how they fall asleep, and what they do when happy. Your partner can simply listen.|Name all five facts within 60 seconds.|Your partner confirms they're correct. No extra points are awarded in this version.",
  "hint.card.26": "Gently let your baby feel three safe textures: soft fabric, a fluffy toy, and a smooth surface. Stop if they seem uncomfortable.|Your baby reacts to at least one texture (a look, movement, or sound) within 45 seconds.|",
  "hint.card.27": "Invite your baby to explore two familiar toys.|Your baby shows interest within 45 seconds.|",
  "hint.card.28": "Try to spark a laugh or happy squeal. No tickling or startling.|A laugh or happy squeal within 60 seconds.|",
  "hint.card.29": "Read your baby's cues: curious, tired, or ready for a break. Say what signs helped you decide.|Name a mood and explain the cues within 30 seconds.|",
  "hint.card.30": "Place a soft toy near your baby's hand, with an adult supervising at all times.|Your baby notices or reaches for the toy within 40 seconds.|",
  "card.difficulty.Лёгкая": "Easy",
  "card.difficulty.Средняя": "Medium",
  "card.difficulty.Сложная": "Hard",
  "card.tag.Подготовка": "Preparation",
  "card.tag.Ночной уход": "Night care",
  "card.tag.Забота": "Care",
  "card.tag.Игровое": "Game",
  "card.tag.Быт": "Household",
  "card.tag.Особое": "Special",
  "game.timer.duration": " · Time: {seconds}s · timer starts manually",
  "game.hint.important.body": "The active player performs the challenge. Your baby's participation is always optional. Stop if your baby gets tired or upset—use “Skip without penalty”. You choose the result.",
  "game.hint.care.when": "A ticket is added to Tickets → Tasks. The default due date is set automatically and can be adjusted from 1 to 14 days.",
  "game.hint.care.when.points": "Immediately: one point goes to your partner. If you have no points, no debt is created. No ticket is added.",
  "game.hint.care.when.nextReward": "This applies to your next reward: it loses one effect once, then the effect is removed.",
  "game.hint.care.ready": "Tap “Done” on the ticket.",
  "game.hint.care.cancel": "Yes. You can offer compensation (your partner must accept it) or use an ability card. “Night Shift Immunity” only works on cards marked “Night Care”. This never cancels urgent baby care.",
  "game.hint.reward.apply.ability": "Find it under Tickets → Special Abilities. Tap “Use”, choose an eligible active care ticket, and confirm. It's a one-time ability; if there is no eligible ticket, it is not used. Urgent care is never cancelled.",
  "game.hint.reward.apply.instant": "The points are added immediately, on top of the point earned for the successful challenge.",
  "game.hint.reward.apply.choice": "Two different rewards are shown. Choose one; the other goes back into the deck.",
  "game.hint.reward.apply.ticket": "A ticket is added under Tickets → Rewards. Agree on a time with your partner (within 1–14 days), then mark it as done.",
  "game.card.difficulty": "Difficulty: {level}",
  "game.mic.on": "Microphone on; audio is not recorded.",
  "game.mic.off": "Microphone is off; choose the result manually."
};
  Object.assign(messages.en, baseContentMessages);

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

  function localizeCard(card) {
    if (!card || currentLanguage !== 'en') return card;
    const prefix = 'card.' + card.number + '.';
    const title = translate(prefix + 'title');
    if (title === prefix + 'title') return card;
    const localized = { ...card, title, description: translate(prefix + 'description') };
    if (card.difficulty) localized.difficulty = translate('card.difficulty.' + card.difficulty);
    // Keep internal card tags unchanged: game rules compare their canonical Russian values.
    return localized;
  }

  function cardHint(number) {
    const key = 'hint.card.' + Number(number);
    const value = translate(key);
    return value === key ? null : value;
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
    hasTranslation,
    localizeCard,
    cardHint
  });
})();
