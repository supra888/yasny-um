/**
 * Игровой модуль приложения «Ясный Ум».
 *
 * Поддерживаемые игры:
 *   cards  — поиск парных карточек;
 *   math   — пошаговые арифметические цепочки;
 *   quests — задания на житейскую логику.
 *
 * Модуль не управляет статистикой и сложностью. После завершения раунда
 * он передаёт результат в window.BrainApp.finishRound(...).
 */

(() => {
  "use strict";

  const GAME_TITLES = {
    cards: "Карточки на память",
    math: "Устный счёт",
    quests: "Житейская логика"
  };

  const CARD_SYMBOLS = [
    "🍎", "🍐", "🍊", "🍋", "🍇", "🍓", "🍒", "🍉",
    "🥕", "🌻", "🌷", "🐈", "🐕", "🐦", "🐢", "🦋"
  ];

  // Резервный набор вопросов. Используется, если /api/quests недоступен.
  const QUEST_FALLBACK = [
    { id: 1, difficulty: 1, question: "Мария испекла пирог и разделила его на 4 равные части. Сколько кусочков пирога получилось?", options: ["2 кусочка", "4 кусочка", "6 кусочков", "8 кусочков"], correct_index: 1, explanation: "Если пирог разделили на 4 равные части, то и получилось ровно 4 кусочка." },
    { id: 2, difficulty: 1, question: "На столе лежало 3 яблока. Одно яблоко забрали и съели. Сколько яблок осталось на столе?", options: ["1 яблоко", "2 яблока", "3 яблока", "Ни одного"], correct_index: 1, explanation: "Было 3 яблока, одно забрали: 3 − 1 = 2. На столе осталось 2 яблока." },
    { id: 3, difficulty: 1, question: "Какое время года идет сразу после лета?", options: ["Зима", "Весна", "Осень", "Новый год"], correct_index: 2, explanation: "После лета наступает осень." },
    { id: 4, difficulty: 1, question: "У бабушки на окне стояло 5 горшков с цветами. Она полила 2 горшка. Сколько всего горшков с цветами осталось на окне?", options: ["2 горшка", "3 горшка", "5 горшков", "7 горшков"], correct_index: 2, explanation: "Полив цветов не уменьшает их количество. Все 5 горшков остались на окне." },
    { id: 5, difficulty: 1, question: "Внук принес из магазина пакет молока, буханку хлеба и пачку чая. Сколько всего предметов принес внук?", options: ["2 предмета", "3 предмета", "4 предмета", "5 предметов"], correct_index: 1, explanation: "Молоко, хлеб и чай — всего 3 предмета." },
    { id: 6, difficulty: 2, question: "Автобус едет из одного поселка в другой. В салоне сидело 10 человек. На первой остановке вышло 3 человека, а вошло 2. Сколько пассажиров стало в автобусе?", options: ["8 человек", "9 человек", "10 человек", "11 человек"], correct_index: 1, explanation: "10 − 3 = 7. Затем 7 + 2 = 9 человек." },
    { id: 7, difficulty: 2, question: "Внуку сейчас 7 лет, а его дедушка на 50 лет старше. Сколько лет дедушке?", options: ["55 лет", "57 лет", "60 лет", "67 лет"], correct_index: 1, explanation: "7 + 50 = 57 лет." },
    { id: 8, difficulty: 2, question: "На швейной фабрике мастер за 1 час подшивает 2 занавески. Сколько занавесок подошьет мастер за 3 часа работы?", options: ["4 занавески", "5 занавесок", "6 занавесок", "8 занавесок"], correct_index: 2, explanation: "За 3 часа мастер подшьет 2 × 3 = 6 занавесок." },
    { id: 9, difficulty: 2, question: "У кота Барсика родились котята: 3 рыжих и 2 черных. Сколько всего котят у Барсика?", options: ["2 котёнка", "3 котёнка", "5 котят", "6 котят"], correct_index: 2, explanation: "3 + 2 = 5 котят." },
    { id: 10, difficulty: 2, question: "Какое число должно идти следующим в ряду: 2, 4, 6, 8, ...?", options: ["9", "10", "12", "14"], correct_index: 1, explanation: "Числа увеличиваются на 2. После 8 идет 10." },
    { id: 11, difficulty: 3, question: "В саду распустились розы и тюльпаны. Всего 15 цветов. Из них 7 — розы. Сколько тюльпанов распустилось в саду?", options: ["7 тюльпанов", "8 тюльпанов", "15 тюльпанов", "22 тюльпана"], correct_index: 1, explanation: "15 − 7 = 8 тюльпанов." },
    { id: 12, difficulty: 3, question: "Семья из трех человек решила попить чаю с печеньем. Каждому досталось ровно по 4 печенья, и еще 2 печенья осталось в пачке. Сколько всего печенья было в пачке?", options: ["10 печений", "12 печений", "14 печений", "16 печений"], correct_index: 2, explanation: "3 × 4 = 12. Еще 2 печенья остались: 12 + 2 = 14." },
    { id: 13, difficulty: 3, question: "Петр вышел из дома в магазин в 10:00 утра. Дорога туда заняла 15 минут, покупки заняли 20 минут, а обратная дорога — снова 15 минут. Во сколько Петр вернулся домой?", options: ["В 10:35", "В 10:40", "В 10:50", "В 11:00"], correct_index: 2, explanation: "15 + 20 + 15 = 50 минут. Петр вернулся в 10:50." },
    { id: 14, difficulty: 3, question: "В коробке лежат 5 красных и 5 синих пуговиц. Какое минимальное количество пуговиц нужно вытащить с закрытыми глазами, чтобы среди них обязательно оказалось хотя бы две пуговицы одного цвета?", options: ["2 пуговицы", "3 пуговицы", "5 пуговиц", "6 пуговиц"], correct_index: 1, explanation: "Достаточно вытащить 3 пуговицы: при двух возможных цветах хотя бы две из них обязательно будут одного цвета." },
    { id: 15, difficulty: 3, question: "Улитка за день поднимается вверх по дереву на 3 метра, а за ночь соскальзывает вниз на 2 метра. На какой день она доберется до вершины дерева высотой 5 метров?", options: ["На 3-й день", "На 4-й день", "На 5-й день", "На 6-й день"], correct_index: 0, explanation: "После двух ночей улитка находится на высоте 2 метров. На третий день она поднимется еще на 3 метра и достигнет вершины." },
    { id: 16, difficulty: 4, question: "Две хозяйки варили варенье. Первая использовала 3 кг сахара на 2 одинаковые банки варенья, а вторая — 6 кг сахара на 4 такие же банки. Чье варенье слаще, если объем банок одинаковый?", options: ["У первой хозяйки", "У второй хозяйки", "Варенье одинаковой сладости", "Невозможно определить"], correct_index: 2, explanation: "У обеих хозяек получается по 1,5 кг сахара на банку: 3 ÷ 2 = 6 ÷ 4 = 1,5." },
    { id: 17, difficulty: 4, question: "Ученик прочитал книгу за 3 дня. В первый день он прочитал половину всей книги, во второй — треть оставшихся страниц, а в третий — последние 40 страниц. Сколько всего страниц в книге?", options: ["80 страниц", "120 страниц", "160 страниц", "200 страниц"], correct_index: 1, explanation: "После первого и второго дней осталось треть книги. Эта треть равна 40 страницам, значит вся книга содержит 40 × 3 = 120 страниц." },
    { id: 18, difficulty: 4, question: "В комнате 4 угла. В каждом угле сидит по кошке. Напротив каждой кошки сидят еще 3 кошки. Сколько всего кошек в комнате?", options: ["4 кошки", "8 кошек", "12 кошек", "16 кошек"], correct_index: 0, explanation: "Всего 4 кошки — по одной в каждом углу. Каждая из них видит остальных трех." },
    { id: 19, difficulty: 4, question: "Поезд длиной 200 метров проезжает мимо столба за 10 секунд. С какой скоростью движется поезд?", options: ["10 м/с", "20 м/с", "30 м/с", "200 м/с"], correct_index: 1, explanation: "Скорость равна расстоянию, деленному на время: 200 ÷ 10 = 20 м/с." },
    { id: 20, difficulty: 4, question: "Сколько раз за одни сутки минутная и часовая стрелки совпадают друг с другом?", options: ["22 раза", "24 раза", "26 раз", "48 раз"], correct_index: 0, explanation: "За 12 часов стрелки совпадают 11 раз, следовательно, за сутки — 22 раза." },
    { id: 21, difficulty: 5, question: "У фермера есть гуси и кролики. Всего у них 20 голов и 56 ног. Сколько у фермера гусей и сколько кроликов?", options: ["10 гусей и 10 кроликов", "12 гусей и 8 кроликов", "14 гусей и 6 кроликов", "16 гусей и 4 кролика"], correct_index: 1, explanation: "Если бы все животные были гусями, было бы 40 ног. Разница 16 ног. У каждого кролика на 2 ноги больше, чем у гуся, значит кроликов 16 ÷ 2 = 8, а гусей 12." },
    { id: 22, difficulty: 5, question: "Три друга — Алексей, Борис и Виктор — заняли призовые места (1, 2, 3) в шахматном турнире. Известно, что Алексей занял не 2-е и не 3-е место, а Борис занял не 3-е место. Какое место занял Виктор?", options: ["1-е место", "2-е место", "3-е место", "Невозможно определить"], correct_index: 2, explanation: "Алексей занял первое место. Борис не третий, поэтому он второй. Виктор занял третье место." },
    { id: 23, difficulty: 5, question: "В корзине лежат яблоки. Если раздать их детям по 3 штуки, то 2 яблока останутся лишними. Если же раздать по 4 штуки, то 3 яблок не хватит. Сколько яблок в корзине?", options: ["14 яблок", "17 яблок", "20 яблок", "23 яблока"], correct_index: 1, explanation: "Пусть детей 5. При раздаче по 3 яблока получится 3 × 5 + 2 = 17 яблок. При раздаче по 4 не хватит 3 яблок." },
    { id: 24, difficulty: 5, question: "Часы показывают ровно 3 часа дня. Какое наименьшее время должно пройти, чтобы минутная и часовая стрелки снова образовали прямой угол (90 градусов)?", options: ["Ровно 15 минут", "Около 16 минут и 22 секунд", "Ровно 20 минут", "Около 32 минут"], correct_index: 1, explanation: "Минутная стрелка движется быстрее часовой. Следующее положение под прямым углом наступит примерно через 16 минут 22 секунды." },
    { id: 25, difficulty: 5, question: "Пешеход и велосипедист одновременно отправились навстречу друг другу из двух городов, расстояние между которыми 30 км. Скорость пешехода 4 км/ч, а велосипедиста — 11 км/ч. Через сколько часов они встретятся?", options: ["Через 1,5 часа", "Через 2 часа", "Через 2,5 часа", "Через 3 часа"], correct_index: 1, explanation: "Скорость сближения равна 4 + 11 = 15 км/ч. Время встречи: 30 ÷ 15 = 2 часа." },
    { id: 26, difficulty: 1, question: "На вешалке висело 4 пальто. Пришел хозяин и повесил свое пальто. Сколько всего пальто стало на вешалке?", options: ["3 пальто", "4 пальто", "5 пальто", "6 пальто"], correct_index: 2, explanation: "На вешалке было 4 пальто, добавилось еще одно: 4 + 1 = 5." },
    { id: 27, difficulty: 2, question: "В комнате горело 5 свечей. Две свечи погасли от сквозняка. Сколько свечей осталось?", options: ["2 свечи", "3 свечи", "5 свечей", "Ни одной"], correct_index: 2, explanation: "Все 5 свечей остались на месте. Две из них просто погасли." },
    { id: 28, difficulty: 3, question: "Брат и сестра собирали грибы. Сестра нашла 12 грибов, а брат — в 2 раза меньше. Сколько всего грибов они собрали вместе?", options: ["12 грибов", "16 грибов", "18 грибов", "24 гриба"], correct_index: 2, explanation: "Брат нашел 12 ÷ 2 = 6 грибов. Вместе они собрали 12 + 6 = 18 грибов." },
    { id: 29, difficulty: 4, question: "Сумма трех последовательных натуральных чисел равна 36. Чему равно меньшее из этих чисел?", options: ["10", "11", "12", "13"], correct_index: 1, explanation: "Три числа — 11, 12 и 13. Их сумма равна 36, поэтому меньшее число — 11." },
    { id: 30, difficulty: 5, question: "В бочку налили воду. В первый день из нее взяли половину воды, во второй — треть оставшейся воды, а в третий — оставшиеся 20 литров. Какой объем воды был в бочке изначально?", options: ["40 литров", "50 литров", "60 литров", "80 литров"], correct_index: 2, explanation: "После первого и второго дней осталась треть первоначального объема. Если эта треть равна 20 литрам, изначально было 20 × 3 = 60 литров." }
  ];

  let activeGame = null;
  let questCache = null;

  function clampDifficulty(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return 2;
    return Math.max(1, Math.min(10, Math.round(number)));
  }

  function getElement(id) {
    return document.getElementById(id);
  }

  function createElement(tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    if (text !== undefined && text !== null) element.textContent = String(text);
    return element;
  }

  function setGameHeading(instruction) {
    const instructionElement = getElement("game-instruction");
    if (instructionElement) instructionElement.textContent = instruction;
  }

  function getBoard() {
    const board = getElement("game-board");
    if (!board) throw new Error("Не найден контейнер #game-board.");
    board.replaceChildren();
    return board;
  }

  function createContext(gameType, difficulty) {
    return {
      gameType,
      difficulty,
      startedAt: getNow(),
      errors: 0,
      finished: false,
      timeouts: new Set(),
      intervals: new Set(),
      cleanups: []
    };
  }

  function getNow() {
    return (window.performance && typeof window.performance.now === "function")
      ? window.performance.now()
      : Date.now();
  }

  function isCurrent(context) {
    return activeGame === context && !context.finished;
  }

  function addTimeout(context, callback, delay) {
    const id = window.setTimeout(() => {
      context.timeouts.delete(id);
      if (isCurrent(context)) callback();
    }, delay);
    context.timeouts.add(id);
    return id;
  }

  function addInterval(context, callback, delay) {
    const id = window.setInterval(() => {
      if (isCurrent(context)) callback();
    }, delay);
    context.intervals.add(id);
    return id;
  }

  function addListener(context, target, eventName, handler) {
    target.addEventListener(eventName, handler);
    context.cleanups.push(() => target.removeEventListener(eventName, handler));
  }

  function stopContext(context) {
    context.timeouts.forEach((id) => window.clearTimeout(id));
    context.intervals.forEach((id) => window.clearInterval(id));
    context.cleanups.forEach((cleanup) => cleanup());
    context.timeouts.clear();
    context.intervals.clear();
    context.cleanups = [];
  }

  function finishGame(context, normTimeSec, explanation) {
    if (!isCurrent(context)) return;

    context.finished = true;
    const durationSec = Math.max(0.1, (getNow() - context.startedAt) / 1000);
    stopContext(context);

    if (!window.BrainApp || typeof window.BrainApp.finishRound !== "function") {
      console.error("BrainApp.finishRound не найден. Проверьте подключение app.js перед games.js.");
      return;
    }

    window.BrainApp.finishRound({
      gameType: context.gameType,
      errors: context.errors,
      durationSec,
      normTimeSec,
      explanation: explanation || "Упражнение завершено. Отличная работа!"
    });
  }

  function cleanup() {
    if (activeGame) {
      stopContext(activeGame);
      activeGame.finished = true;
      activeGame = null;
    }

    const board = getElement("game-board");
    if (board) board.replaceChildren();
  }

  function start(gameType, difficulty) {
    cleanup();

    const normalizedDifficulty = clampDifficulty(difficulty);
    if (!Object.prototype.hasOwnProperty.call(GAME_TITLES, gameType)) {
      console.error("Неизвестный тип игры:", gameType);
      return;
    }

    activeGame = createContext(gameType, normalizedDifficulty);

    try {
      if (gameType === "cards") startCards(activeGame);
      if (gameType === "math") startMath(activeGame);
      if (gameType === "quests") startQuests(activeGame);
    } catch (error) {
      console.error("Не удалось запустить игру:", error);
      const board = getElement("game-board");
      if (board) {
        board.replaceChildren(createElement("p", "game-error", "Не удалось запустить упражнение. Вернитесь на главный экран и попробуйте снова."));
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Игра 1. Карточки
  // ---------------------------------------------------------------------------

  function getCardSettings(difficulty) {
    if (difficulty <= 2) return { rows: 2, columns: 2, previewSec: 5, normTimeSec: 45 };
    if (difficulty <= 4) return { rows: 2, columns: 3, previewSec: 4, normTimeSec: 55 };
    if (difficulty <= 7) return { rows: 3, columns: 4, previewSec: 3, normTimeSec: 80 };
    return { rows: 4, columns: 4, previewSec: 2, normTimeSec: 100 };
  }

  function shuffle(items) {
    const result = items.slice();
    for (let index = result.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.floor(Math.random() * (index + 1));
      [result[index], result[randomIndex]] = [result[randomIndex], result[index]];
    }
    return result;
  }

  function startCards(context) {
    const board = getBoard();
    const settings = getCardSettings(context.difficulty);
    const pairCount = (settings.rows * settings.columns) / 2;
    const symbols = shuffle(CARD_SYMBOLS).slice(0, pairCount);
    const deck = shuffle(symbols.flatMap((symbol, pairId) => [
      { id: `${pairId}-a`, pairId, symbol },
      { id: `${pairId}-b`, pairId, symbol }
    ]));

    const status = createElement("p", "cards-status", `Запомните расположение карточек. Осталось: ${settings.previewSec} сек.`);
    const progress = createElement("p", "cards-progress", `Найдено пар: 0 из ${pairCount}`);
    const grid = createElement("div", "cards-grid");
    grid.style.setProperty("--cards-columns", String(settings.columns));

    const cardElements = new Map();
    const state = {
      previewing: true,
      locked: true,
      firstCard: null,
      matchedPairs: 0
    };

    deck.forEach((card, index) => {
      const button = createElement("button", "memory-card is-open", card.symbol);
      button.type = "button";
      button.dataset.cardId = card.id;
      button.dataset.pairId = String(card.pairId);
      button.setAttribute("aria-label", `Карточка ${index + 1}: ${card.symbol}`);
      button.disabled = true;
      grid.appendChild(button);
      cardElements.set(card.id, button);

      addListener(context, button, "click", () => {
        if (!isCurrent(context) || state.locked || button.classList.contains("is-open") || button.classList.contains("is-matched")) return;

        revealCard(button, card);

        if (!state.firstCard) {
          state.firstCard = { card, button };
          return;
        }

        const first = state.firstCard;
        state.firstCard = null;

        if (first.card.pairId === card.pairId) {
          first.button.classList.add("is-matched");
          button.classList.add("is-matched");
          first.button.disabled = true;
          button.disabled = true;
          state.matchedPairs += 1;
          progress.textContent = `Найдено пар: ${state.matchedPairs} из ${pairCount}`;

          if (state.matchedPairs === pairCount) {
            status.textContent = "Все пары найдены!";
            finishGame(context, settings.normTimeSec, "Вы нашли все парные карточки. Отличная тренировка зрительной памяти!");
          }
        } else {
          context.errors += 1;
          state.locked = true;
          status.textContent = "Карточки не совпали. Попробуйте ещё раз.";

          addTimeout(context, () => {
            hideCard(first.button);
            hideCard(button);
            state.locked = false;
            status.textContent = "Найдите все пары одинаковых карточек.";
          }, 850);
        }
      });
    });

    board.append(status, progress, grid);
    setGameHeading("Сначала запомните расположение картинок, затем найдите все одинаковые пары.");

    let secondsLeft = settings.previewSec;
    addInterval(context, () => {
      secondsLeft -= 1;
      if (secondsLeft > 0) {
        status.textContent = `Запомните расположение карточек. Осталось: ${secondsLeft} сек.`;
      } else {
        // Интервал очищается здесь, чтобы не продолжать отсчёт после показа.
        context.intervals.forEach((id) => window.clearInterval(id));
        context.intervals.clear();
        state.previewing = false;
        state.locked = false;
        cardElements.forEach((button) => {
          button.classList.remove("is-open");
          button.classList.add("is-hidden");
          button.textContent = "?";
          button.disabled = false;
          button.setAttribute("aria-label", "Закрытая карточка");
        });
        status.textContent = "Найдите все пары одинаковых карточек.";
      }
    }, 1000);
  }

  function revealCard(button, card) {
    button.classList.remove("is-hidden");
    button.classList.add("is-open");
    button.textContent = card.symbol;
    button.setAttribute("aria-label", `Открытая карточка: ${card.symbol}`);
  }

  function hideCard(button) {
    button.classList.remove("is-open");
    button.classList.add("is-hidden");
    button.textContent = "?";
    button.setAttribute("aria-label", "Закрытая карточка");
  }

  // ---------------------------------------------------------------------------
  // Игра 2. Устный счёт
  // ---------------------------------------------------------------------------

  function getMathSettings(difficulty) {
    const length = Math.min(6, Math.max(2, Math.ceil(difficulty / 2) + 1));
    return {
      length,
      normTimeSec: 22 + length * 12
    };
  }

  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function getDivisors(value) {
    const divisors = [];
    for (let divisor = 2; divisor <= 9; divisor += 1) {
      if (value % divisor === 0 && value / divisor > 0) divisors.push(divisor);
    }
    return divisors;
  }

  function createMathChain(difficulty, length) {
    let value = difficulty <= 2 ? randomInt(5, 15) : randomInt(10, 25 + difficulty * 2);
    const steps = [];

    for (let index = 0; index < length; index += 1) {
      const allowed = difficulty <= 2
        ? ["+", "−"]
        : difficulty <= 4
          ? ["+", "−"]
          : difficulty <= 8
            ? ["+", "−", "×"]
            : ["+", "−", "×", "÷"];

      let operation = "+";
      let operand = randomInt(2, difficulty <= 4 ? 9 : 15);
      let nextValue = value + operand;
      let operationFound = false;

      // Несколько попыток подобрать разнообразное действие с положительным
      // промежуточным результатом и без слишком больших чисел.
      for (let attempt = 0; attempt < 12; attempt += 1) {
        operation = allowed[randomInt(0, allowed.length - 1)];

        if (operation === "+") {
          operand = randomInt(2, difficulty <= 4 ? 9 : 15);
          nextValue = value + operand;
        } else if (operation === "−") {
          const maxSubtract = Math.min(difficulty <= 4 ? 9 : 20, value - 1);
          if (maxSubtract < 1) continue;
          operand = randomInt(1, maxSubtract);
          nextValue = value - operand;
        } else if (operation === "×") {
          operand = randomInt(2, difficulty <= 6 ? 4 : 5);
          nextValue = value * operand;
        } else {
          const divisors = getDivisors(value);
          if (divisors.length === 0) continue;
          operand = divisors[randomInt(0, divisors.length - 1)];
          nextValue = value / operand;
        }

        if (nextValue > 0 && nextValue <= 500) {
          operationFound = true;
          break;
        }
      }

      // Надёжный запасной вариант: сложение всегда сохраняет положительный результат.
      if (!operationFound) {
        operation = "+";
        operand = randomInt(2, 8);
        nextValue = value + operand;
      }

      steps.push({ start: value, operation, operand, answer: nextValue });
      value = nextValue;
    }

    return steps;
  }

  function startMath(context) {
    const board = getBoard();
    const settings = getMathSettings(context.difficulty);
    const steps = createMathChain(context.difficulty, settings.length);
    const state = { stepIndex: 0, input: "", locked: false };

    const stepLabel = createElement("p", "math-step-label");
    const expression = createElement("div", "math-expression");
    const answerDisplay = createElement("div", "math-answer-display", "Ваш ответ");
    answerDisplay.setAttribute("aria-live", "polite");
    answerDisplay.setAttribute("aria-label", "Поле введённого ответа");
    const feedback = createElement("p", "math-feedback", "Введите результат действия.");
    feedback.setAttribute("aria-live", "polite");
    const keypad = createElement("div", "math-keypad");

    const digits = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "←", "0", "Готово"];
    digits.forEach((key) => {
      const button = createElement("button", key === "Готово" ? "math-key math-key-submit" : key === "←" ? "math-key math-key-delete" : "math-key", key);
      button.type = "button";
      button.dataset.key = key;
      if (key === "Готово") button.setAttribute("aria-label", "Проверить ответ");
      else if (key === "←") button.setAttribute("aria-label", "Удалить последнюю цифру");
      else button.setAttribute("aria-label", `Цифра ${key}`);
      keypad.appendChild(button);

      addListener(context, button, "click", () => {
        if (state.locked || !isCurrent(context)) return;
        if (key === "Готово") {
          submitMathAnswer();
        } else if (key === "←") {
          state.input = state.input.slice(0, -1);
          updateMathInput();
        } else if (state.input.length < 6) {
          state.input += key;
          updateMathInput();
        }
      });
    });

    board.append(stepLabel, expression, answerDisplay, feedback, keypad);
    setGameHeading("Выполняйте действия по очереди и вводите результат каждого шага.");

    function updateMathInput() {
      answerDisplay.textContent = state.input || "Ваш ответ";
      answerDisplay.classList.toggle("is-empty", !state.input);
    }

    function renderStep() {
      const step = steps[state.stepIndex];
      stepLabel.textContent = `Шаг ${state.stepIndex + 1} из ${steps.length}`;
      expression.textContent = `${step.start} ${step.operation} ${step.operand} = ?`;
      state.input = "";
      updateMathInput();
      feedback.textContent = "Введите результат действия.";
      feedback.className = "math-feedback";
    }

    function submitMathAnswer() {
      if (!state.input) {
        feedback.textContent = "Сначала введите число.";
        feedback.className = "math-feedback is-warning";
        return;
      }

      const step = steps[state.stepIndex];
      const answer = Number(state.input);

      if (answer !== step.answer) {
        context.errors += 1;
        state.input = "";
        updateMathInput();
        feedback.textContent = "Пока неверно. Попробуйте ещё раз.";
        feedback.className = "math-feedback is-error";
        return;
      }

      state.locked = true;
      feedback.textContent = "Верно!";
      feedback.className = "math-feedback is-success";

      addTimeout(context, () => {
        state.stepIndex += 1;
        if (state.stepIndex >= steps.length) {
          finishGame(context, settings.normTimeSec, "Вы правильно завершили всю арифметическую цепочку. Отличная работа!");
          return;
        }
        state.locked = false;
        renderStep();
      }, 450);
    }

    addListener(context, document, "keydown", (event) => {
      if (!isCurrent(context) || state.locked) return;
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        if (state.input.length < 6) {
          state.input += event.key;
          updateMathInput();
        }
      } else if (event.key === "Backspace") {
        event.preventDefault();
        state.input = state.input.slice(0, -1);
        updateMathInput();
      } else if (event.key === "Enter") {
        event.preventDefault();
        submitMathAnswer();
      }
    });

    renderStep();
  }

  // ---------------------------------------------------------------------------
  // Игра 3. Житейская логика
  // ---------------------------------------------------------------------------

  function normalizeQuest(item) {
    if (!item || typeof item !== "object") return null;
    const id = Number(item.id);
    const difficulty = Number(item.difficulty);
    if (!Number.isFinite(id) || !Number.isFinite(difficulty)) return null;
    if (typeof item.question !== "string" || !Array.isArray(item.options) || item.options.length < 2) return null;

    const options = item.options.map((option) => String(option));
    const correctIndex = Number(item.correct_index);
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) return null;

    return {
      id,
      difficulty: Math.max(1, Math.min(5, Math.round(difficulty))),
      question: item.question,
      options,
      correct_index: correctIndex,
      explanation: typeof item.explanation === "string" ? item.explanation : "Ответ разобран. Продолжайте тренироваться!"
    };
  }

  async function loadQuests(context) {
    if (questCache && questCache.length > 0) return questCache;

    try {
      const response = await fetch("/api/quests");
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("Сервер вернул неверный формат заданий.");

      const normalized = data.map(normalizeQuest).filter(Boolean);
      if (normalized.length === 0) throw new Error("Список заданий пуст или повреждён.");

      questCache = normalized;
      return questCache;
    } catch (error) {
      console.warn("Не удалось загрузить задания с сервера. Используем резервный набор.", error);
      questCache = QUEST_FALLBACK.map(normalizeQuest).filter(Boolean);
      return questCache;
    }
  }

  function selectQuest(quests, difficulty) {
    const targetDifficulty = Math.min(5, Math.max(1, Math.ceil(difficulty / 2)));
    const appState = window.BrainApp && typeof window.BrainApp.getState === "function"
      ? window.BrainApp.getState()
      : {};
    const solved = Array.isArray(appState.solved_quests) ? appState.solved_quests.map(Number) : [];

    const unsolved = quests.filter((quest) => !solved.includes(quest.id));
    const exactLevel = unsolved.filter((quest) => quest.difficulty === targetDifficulty);

    if (exactLevel.length > 0) return exactLevel[randomInt(0, exactLevel.length - 1)];
    if (unsolved.length > 0) {
      // Если вопросы нужного уровня закончились, берём ближайший доступный уровень.
      const nearestDistance = Math.min(...unsolved.map((quest) => Math.abs(quest.difficulty - targetDifficulty)));
      const nearest = unsolved.filter((quest) => Math.abs(quest.difficulty - targetDifficulty) === nearestDistance);
      return nearest[randomInt(0, nearest.length - 1)];
    }

    // Все вопросы уже пройдены: разрешаем повторный цикл.
    return quests[randomInt(0, quests.length - 1)];
  }

  async function startQuests(context) {
    const board = getBoard();
    setGameHeading("Прочитайте задачу и выберите один правильный ответ.");
    board.appendChild(createElement("p", "quests-loading", "Загружаем задание…"));

    const quests = await loadQuests(context);
    if (!isCurrent(context)) return;

    const quest = selectQuest(quests, context.difficulty);
    // Время раунда начинаем считать после загрузки задания, чтобы ожидание сети
    // не ухудшало результат пользователя.
    context.startedAt = getNow();
    if (!quest) {
      board.replaceChildren(createElement("p", "game-error", "Пока нет доступных заданий. Попробуйте позже."));
      return;
    }

    board.replaceChildren();
    const levelLabel = createElement("p", "quests-level", `Задание · уровень ${quest.difficulty} из 5`);
    const question = createElement("h3", "quests-question", quest.question);
    const optionsList = createElement("div", "quests-options");
    const feedback = createElement("div", "quests-feedback");
    feedback.setAttribute("aria-live", "polite");
    const explanation = createElement("p", "quests-explanation", quest.explanation);
    const finishButton = createElement("button", "btn btn-primary quests-continue", "Завершить задание");
    finishButton.type = "button";
    finishButton.hidden = true;

    let answered = false;

    quest.options.forEach((option, index) => {
      const button = createElement("button", "quest-option", option);
      button.type = "button";
      button.setAttribute("aria-label", `Вариант ${index + 1}: ${option}`);
      optionsList.appendChild(button);

      addListener(context, button, "click", () => {
        if (answered || !isCurrent(context)) return;
        answered = true;
        const isCorrect = index === quest.correct_index;
        if (!isCorrect) context.errors += 1;

        optionsList.querySelectorAll("button").forEach((optionButton, optionIndex) => {
          optionButton.disabled = true;
          if (optionIndex === quest.correct_index) optionButton.classList.add("is-correct");
          else if (optionIndex === index) optionButton.classList.add("is-wrong");
        });

        feedback.textContent = isCorrect
          ? "Верно! Вы выбрали правильный ответ."
          : `Это не совсем верно. Правильный ответ: ${quest.options[quest.correct_index]}.`;
        feedback.className = `quests-feedback ${isCorrect ? "is-success" : "is-error"}`;
        explanation.hidden = false;
        finishButton.hidden = false;

        if (isCorrect && window.BrainApp && typeof window.BrainApp.markQuestSolved === "function") {
          window.BrainApp.markQuestSolved(quest.id);
        }
      });
    });

    explanation.hidden = true;
    addListener(context, finishButton, "click", () => {
      finishGame(context, 35 + quest.difficulty * 10, quest.explanation);
    });

    board.append(levelLabel, question, optionsList, feedback, explanation, finishButton);
  }

  window.BrainGames = {
    start,
    cleanup
  };
})();
