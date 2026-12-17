/**
 * Ядро приложения «Ясный Ум» (Шаг 2)
 * Отвечает за состояние, localStorage, расчет адаптивной сложности,
 * отображение дашборда и фоновую синхронизацию с сервером.
 */

const STORAGE_KEY = "brain_trainer_state_v1";

const GAME_NAMES = {
  cards: "Карточки на память",
  math: "Устный счет",
  quests: "Житейская логика"
};

const BrainApp = (() => {
  // Состояние по умолчанию
  let state = {
    device_id: "",
    streak_days: 0,
    last_played_date: null,
    difficulties: {
      cards: 2,
      math: 2,
      quests: 2
    },
    // Статистика по дням в формате { "YYYY-MM-DD": { count: 2, totalScore: 180 } }
    daily_history: {},
    // Несинхронизированные логи для отправки на сервер
    unsynced_logs: [],
    // ID решенных квестов, чтобы не повторять их подряд
    solved_quests: []
  };

  // Очередь ежедневной тренировки (если запущен режим «Начать тренировку»)
  let dailyQueue = [];
  let currentSession = {
    isDailyMode: false,
    stepIndex: 0,
    totalSteps: 3,
    currentGame: null
  };

  // --- Утилиты дат и UUID ---
  function generateUUID() {
    if (window.crypto && window.crypto.randomUUID) {
      return window.crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function getTodayISO() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function getDaysDiff(dateStr1, dateStr2) {
    const d1 = new Date(dateStr1 + "T00:00:00");
    const d2 = new Date(dateStr2 + "T00:00:00");
    const diffMs = d2 - d1;
    return Math.round(diffMs / (1000 * 60 * 60 * 24));
  }

  // --- Загрузка и сохранение в localStorage ---
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state = {
          ...state,
          ...parsed,
          difficulties: { ...state.difficulties, ...(parsed.difficulties || {}) },
          daily_history: parsed.daily_history || {},
          unsynced_logs: parsed.unsynced_logs || [],
          solved_quests: parsed.solved_quests || []
        };
      }
    } catch (err) {
      console.warn("Не удалось прочитать localStorage, используем новый профиль", err);
    }

    if (!state.device_id) {
      state.device_id = generateUUID();
      saveState();
    }

    // Проверяем актуальность серии дней (если пропустили больше 1 дня — сбрасываем до 0)
    if (state.last_played_date) {
      const diff = getDaysDiff(state.last_played_date, getTodayISO());
      if (diff > 1) {
        state.streak_days = 0;
        saveState();
      }
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn("Ошибка сохранения в localStorage:", err);
    }
  }

  // --- Формула адаптивной сложности (строго по ТЗ) ---
  /**
   * @param {string} gameType - 'cards' | 'math' | 'quests'
   * @param {number} errors - количество допущенных ошибок в раунде (E)
   * @param {number} timeSec - фактическое время прохождения в секундах (T)
   * @param {number} normTimeSec - эталонное время для текущего уровня (T_norm)
   * @returns {{ prevDiff: number, nextDiff: number, delta: number, label: string }}
   */
  function calculateNextDifficulty(gameType, errors, timeSec, normTimeSec) {
    const prevDiff = state.difficulties[gameType] || 2;
    let nextDiff = prevDiff;
    let delta = 0;
    let label = `Уровень ${prevDiff} (сохранен)`;

    if (errors === 0 && timeSec <= normTimeSec) {
      // Быстро и без ошибок -> усложняем
      nextDiff = Math.min(10, prevDiff + 1);
      delta = nextDiff - prevDiff;
      label = delta > 0 ? `Уровень ${nextDiff} (+1)` : `Уровень 10 (макс.)`;
    } else if (errors <= 1 && timeSec <= 1.5 * normTimeSec) {
      // Комфортный темп -> оставляем текущий уровень
      nextDiff = prevDiff;
      delta = 0;
      label = `Уровень ${nextDiff} (комфортно)`;
    } else {
      // Много ошибок (E >= 2) или слишком долго (T > 1.5 * T_norm) -> упрощаем
      nextDiff = Math.max(1, prevDiff - 1);
      delta = nextDiff - prevDiff;
      label = delta < 0 ? `Уровень ${nextDiff} (-1)` : `Уровень 1 (мин.)`;
    }

    state.difficulties[gameType] = nextDiff;
    return { prevDiff, nextDiff, delta, label };
  }

  // --- Расчет оценки успешности раунда (от 40 до 100 баллов для графика) ---
  function calculateRoundScore(errors, timeSec, normTimeSec) {
    let score = 100;
    score -= errors * 15;
    if (timeSec > normTimeSec) {
      const overtimeRatio = (timeSec - normTimeSec) / normTimeSec;
      score -= Math.round(overtimeRatio * 20);
    }
    return Math.max(40, Math.min(100, score));
  }

  // --- Обновление серии дней (Streak) и дневной статистики ---
  function recordDailyProgress(score) {
    const today = getTodayISO();

    if (!state.last_played_date) {
      state.streak_days = 1;
      state.last_played_date = today;
    } else {
      const diff = getDaysDiff(state.last_played_date, today);
      if (diff === 1) {
        state.streak_days += 1;
        state.last_played_date = today;
      } else if (diff > 1) {
        state.streak_days = 1;
        state.last_played_date = today;
      }
    }

    if (!state.daily_history[today]) {
      state.daily_history[today] = { count: 0, totalScore: 0 };
    }
    state.daily_history[today].count += 1;
    state.daily_history[today].totalScore += score;
  }

  // --- Фоновая синхронизация с сервером ---
  async function syncWithServer() {
    const syncIndicator = document.getElementById("sync-indicator");
    const payload = {
      device_id: state.device_id,
      streak_days: state.streak_days,
      last_played_date: state.last_played_date,
      diff_cards: state.difficulties.cards,
      diff_math: state.difficulties.math,
      diff_quests: state.difficulties.quests,
      logs: [...state.unsynced_logs]
    };

    try {
      const response = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      state.unsynced_logs = [];
      saveState();

      if (syncIndicator) {
        syncIndicator.textContent = "Прогресс синхронизирован с сервером ✓";
      }
    } catch (err) {
      if (syncIndicator) {
        syncIndicator.textContent = "Офлайн-режим: прогресс сохранен в телефоне";
      }
    }
  }

  // --- Отрисовка главного экрана и графика за 7 дней ---
  function renderDashboard() {
    const streakEl = document.getElementById("streak-count");
    if (streakEl) {
      streakEl.textContent = String(state.streak_days);
    }

    const lvlCards = document.getElementById("lvl-cards");
    const lvlMath = document.getElementById("lvl-math");
    const lvlQuests = document.getElementById("lvl-quests");
    if (lvlCards) lvlCards.textContent = String(state.difficulties.cards);
    if (lvlMath) lvlMath.textContent = String(state.difficulties.math);
    if (lvlQuests) lvlQuests.textContent = String(state.difficulties.quests);

    const today = getTodayISO();
    const todayStat = state.daily_history[today];
    const statusText = document.getElementById("daily-status-text");
    if (statusText) {
      if (todayStat && todayStat.count >= 3) {
        statusText.textContent = `Сегодня выполнено упражнений: ${todayStat.count}. Отличный результат!`;
      } else {
        statusText.textContent = "3 короткие игры подряд в комфортном темпе";
      }
    }

    renderWeeklyChart();
  }

  function renderWeeklyChart() {
      const chartEl = document.getElementById("weekly-chart");
      if (!chartEl) return;

      // Порядок дней: понедельник — воскресенье
      const dayNames = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

      const now = new Date();
      const today = getTodayISO();

      // Определяем понедельник текущей недели
      const monday = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate()
      );

      const dayOffset = (monday.getDay() + 6) % 7;
      monday.setDate(monday.getDate() - dayOffset);

      let html = "";

      // Генерируем семь дней начиная с понедельника
      for (let i = 0; i < 7; i++) {
          const d = new Date(monday);
          d.setDate(monday.getDate() + i);

          const year = d.getFullYear();
          const month = String(d.getMonth() + 1).padStart(2, "0");
          const day = String(d.getDate()).padStart(2, "0");

          const iso = `${year}-${month}-${day}`;

          const record = state.daily_history[iso];

          const avgScore = record && record.count > 0
              ? Math.round(record.totalScore / record.count)
              : 0;

          const isTodayClass = iso === today ? "is-today" : "";
          const barHeight = avgScore > 0 ? `${avgScore}%` : "6%";
          const emptyClass = avgScore === 0 ? "empty" : "";
          const valText = avgScore > 0 ? `${avgScore}%` : "—";

          html += `
              <div class="chart-col ${isTodayClass}">
                  <span class="chart-val">${valText}</span>
                  <div class="chart-bar-wrap">
                      <div class="chart-bar ${emptyClass}"
                          style="height: ${barHeight}">
                      </div>
                  </div>
                  <span class="chart-day">${dayNames[i]}</span>
              </div>
          `;
      }

      chartEl.innerHTML = html;
  }

  // --- Переключение экранов ---
  function showScreen(screenId) {
    document.querySelectorAll(".screen").forEach((el) => {
      el.classList.remove("active");
    });
    const target = document.getElementById(screenId);
    if (target) {
      target.classList.add("active");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // --- Запуск одиночной игры или ежедневной тренировки ---
  function startSingleGame(gameType) {
    currentSession = {
      isDailyMode: false,
      stepIndex: 0,
      totalSteps: 1,
      currentGame: gameType
    };
    launchGameScreen(gameType);
  }

  function startDailyTraining() {
    dailyQueue = ["cards", "math", "quests"];
    currentSession = {
      isDailyMode: true,
      stepIndex: 0,
      totalSteps: dailyQueue.length,
      currentGame: dailyQueue[0]
    };
    launchGameScreen(dailyQueue[0]);
  }

  function launchGameScreen(gameType) {
    const modeBadge = document.getElementById("game-mode-badge");
    const levelBadge = document.getElementById("game-level-badge");
    const titleEl = document.getElementById("game-title");
    const diff = state.difficulties[gameType] || 2;

    if (modeBadge) {
      modeBadge.textContent = currentSession.isDailyMode
        ? `Этап ${currentSession.stepIndex + 1} из ${currentSession.totalSteps}`
        : "Одиночная игра";
    }
    if (levelBadge) {
      levelBadge.textContent = `Уровень ${diff}`;
    }
    if (titleEl) {
      titleEl.textContent = GAME_NAMES[gameType] || "Упражнение";
    }

    showScreen("screen-game");

    if (window.BrainGames && typeof window.BrainGames.start === "function") {
      window.BrainGames.start(gameType, diff);
    } else {
      const board = document.getElementById("game-board");
      if (board) {
        board.innerHTML = `<p style="text-align:center;">Модуль игр (games.js) будет подключен на Шаге 3.</p>`;
      }
    }
  }

  // --- Завершение раунда (вызывается из games.js) ---
  function finishRound(result) {
    const { gameType, errors, durationSec, normTimeSec, explanation } = result;
    const roundedTime = Math.max(1, Math.round(durationSec));

    const diffUpdate = calculateNextDifficulty(gameType, errors, durationSec, normTimeSec);
    const score = calculateRoundScore(errors, durationSec, normTimeSec);

    recordDailyProgress(score);

    state.unsynced_logs.push({
      game_type: gameType,
      difficulty: diffUpdate.prevDiff,
      errors: errors,
      duration_sec: Number(durationSec.toFixed(1)),
      score: score,
      played_at: new Date().toISOString()
    });

    saveState();
    renderDashboard();
    syncWithServer();

    const iconEl = document.getElementById("result-icon");
    const titleEl = document.getElementById("result-title");
    const msgEl = document.getElementById("result-message");
    const timeEl = document.getElementById("res-time");
    const errEl = document.getElementById("res-errors");
    const diffEl = document.getElementById("res-diff-change");
    const nextBtn = document.getElementById("btn-result-next");

    if (timeEl) timeEl.textContent = `${roundedTime} сек`;
    if (errEl) errEl.textContent = String(errors);
    if (diffEl) diffEl.textContent = diffUpdate.label;

    const isLastDailyStep =
      currentSession.isDailyMode &&
      currentSession.stepIndex >= currentSession.totalSteps - 1;

    if (isLastDailyStep) {
      if (iconEl) iconEl.textContent = "🏆";
      if (titleEl) titleEl.textContent = "Ежедневная тренировка завершена!";
      if (msgEl) {
        msgEl.textContent = explanation
          ? `${explanation} Вы отлично потренировали память, счет и логику сегодня!`
          : "Вы прошли все 3 упражнения! Мозг в отличном тонусе.";
      }
      if (nextBtn) nextBtn.textContent = "Ещё одна тренировка";
    } else if (currentSession.isDailyMode) {
      if (iconEl) iconEl.textContent = "🌟";
      if (titleEl) titleEl.textContent = `Этап ${currentSession.stepIndex + 1} пройден!`;
      if (msgEl) {
        msgEl.textContent = explanation || "Отличный темп! Готовы перейти к следующему упражнению?";
      }
      if (nextBtn) nextBtn.textContent = "Следующая игра →";
    } else {
      if (iconEl) iconEl.textContent = errors === 0 ? "🌟" : "👍";
      if (titleEl) titleEl.textContent = errors === 0 ? "Безупречно!" : "Хорошая тренировка!";
      if (msgEl) {
        msgEl.textContent = explanation || "Регулярная практика делает ум острее с каждым днем.";
      }
      if (nextBtn) nextBtn.textContent = "Сыграть ещё раз";
    }

    showScreen("screen-result");
  }

  // --- Отметка решенного текстового квеста ---
  function markQuestSolved(questId) {
    if (!state.solved_quests.includes(questId)) {
      state.solved_quests.push(questId);
      if (state.solved_quests.length >= 30) {
        state.solved_quests = [];
      }
      saveState();
    }
  }

  // --- Инициализация событий ---
  function init() {
    loadState();
    renderDashboard();
    syncWithServer();

  window.addEventListener("online", () => {
      syncWithServer();
  });

    const btnDaily = document.getElementById("btn-start-daily");
    if (btnDaily) {
      btnDaily.addEventListener("click", () => startDailyTraining());
    }

    document.querySelectorAll(".game-card").forEach((card) => {
      card.addEventListener("click", () => {
        const gameType = card.getAttribute("data-game");
        if (gameType) startSingleGame(gameType);
      });
    });

    const btnExit = document.getElementById("btn-exit-game");
    if (btnExit) {
      btnExit.addEventListener("click", () => {
        if (window.BrainGames && typeof window.BrainGames.cleanup === "function") {
          window.BrainGames.cleanup();
        }
        renderDashboard();
        showScreen("screen-home");
      });
    }

    const btnNext = document.getElementById("btn-result-next");
    if (btnNext) {
      btnNext.addEventListener("click", () => {
        if (currentSession.isDailyMode) {
          if (currentSession.stepIndex < currentSession.totalSteps - 1) {
            currentSession.stepIndex += 1;
            currentSession.currentGame = dailyQueue[currentSession.stepIndex];
            launchGameScreen(currentSession.currentGame);
          } else {
            startDailyTraining();
          }
        } else if (currentSession.currentGame) {
          launchGameScreen(currentSession.currentGame);
        }
      });
    }

    const btnHome = document.getElementById("btn-result-home");
    if (btnHome) {
      btnHome.addEventListener("click", () => {
        renderDashboard();
        showScreen("screen-home");
      });
    }
  }

  document.addEventListener("DOMContentLoaded", init);

  return {
    getState: () => state,
    calculateNextDifficulty,
    finishRound,
    markQuestSolved,
    startSingleGame,
    startDailyTraining
  };
})();

window.BrainApp = BrainApp;
