/**
 * Справка пользователя для приложения «Ясный Ум».
 * Создаёт кнопку на главном экране и доступное модальное окно с правилами.
 * Публичная функция Help() открывает справку.
 */
(() => {
  "use strict";

  function initializeHelp() {
    const homeHeader = document.querySelector("#screen-home .home-header");
    if (!homeHeader || document.getElementById("help-dialog")) return;

    const openButton = document.createElement("button");
    openButton.type = "button";
    openButton.id = "help-open-button";
    openButton.className = "help-open-btn";
    openButton.setAttribute("aria-haspopup", "dialog");
    openButton.setAttribute("aria-controls", "help-dialog");
    openButton.innerHTML = `
      <span class="help-open-btn__icon" aria-hidden="true">?</span>
      <span>Как пользоваться?</span>
    `;

    const dialog = document.createElement("dialog");
    dialog.id = "help-dialog";
    dialog.className = "help-dialog";
    dialog.setAttribute("aria-labelledby", "help-title");
    dialog.setAttribute("aria-describedby", "help-intro");

    dialog.innerHTML = `
      <div class="help-dialog__panel">
        <header class="help-dialog__header">
          <div class="help-dialog__heading">
            <p class="help-dialog__eyebrow">СПРАВКА ПОЛЬЗОВАТЕЛЯ</p>
            <h2 class="help-dialog__title" id="help-title">Как пользоваться «Ясным Умом»</h2>
            <p class="help-dialog__intro" id="help-intro">
              Выбирайте упражнения и тренируйтесь в спокойном, удобном для вас темпе.
            </p>
          </div>
          <button class="help-close-btn" type="button" aria-label="Закрыть справку">
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <div class="help-dialog__content">
          <section class="help-section help-section--accent">
            <h3><span aria-hidden="true">☀️</span> С чего начать</h3>
            <p>
              На главном экране можно выбрать отдельное упражнение или нажать
              «Начать тренировку». В полной тренировке игры идут по очереди:
              карточки, устный счёт, затем житейская логика.
            </p>
            <p>
              После каждого упражнения появляется экран результата. Чтобы перейти
              к следующему упражнению, нажмите кнопку продолжения. Чтобы закончить,
              вернитесь на главный экран.
            </p>
          </section>

          <section class="help-section" id="help-cards">
            <h3><span aria-hidden="true">🃏</span> Карточки на память</h3>
            <ol>
              <li>Сначала все карточки открыты. Постарайтесь запомнить, где находится каждая картинка.</li>
              <li>Когда карточки закроются, нажимайте на них по две, чтобы найти одинаковые пары.</li>
              <li>Совпавшие карточки останутся открытыми. Если картинки разные, они снова закроются через короткое время.</li>
              <li>Продолжайте, пока не найдёте все пары.</li>
            </ol>
            <p class="help-note">Размер поля и время на запоминание зависят от уровня сложности.</p>
          </section>

          <section class="help-section" id="help-math">
            <h3><span aria-hidden="true">🔢</span> Устный счёт</h3>
            <ol>
              <li>Прочитайте пример, показанный на экране.</li>
              <li>Введите ответ с помощью большой цифровой клавиатуры или клавиатуры компьютера.</li>
              <li>Нажмите «Готово», чтобы проверить ответ.</li>
              <li>Если ответ правильный, появится следующий пример. Если ошиблись, можно попробовать ещё раз.</li>
            </ol>
            <p class="help-note">Кнопка «←» удаляет последнюю введённую цифру. Цепочка может состоять из нескольких действий.</p>
          </section>

          <section class="help-section" id="help-quests">
            <h3><span aria-hidden="true">💡</span> Житейская логика</h3>
            <ol>
              <li>Внимательно прочитайте условие задачи.</li>
              <li>Выберите один вариант ответа.</li>
              <li>На экране появится информация о результате, правильный вариант и объяснение.</li>
              <li>Прочитайте объяснение и нажмите «Завершить задание».</li>
            </ol>
          </section>

          <section class="help-section" id="help-levels">
            <h3><span aria-hidden="true">📈</span> Уровни сложности</h3>
            <p>
              У каждой игры свой уровень сложности от 1 до 10. Приложение подбирает
              нагрузку по результатам предыдущих раундов: учитывает время и количество
              ошибок.
            </p>
            <ul>
              <li>Если упражнение выполнено быстро и без ошибок, уровень может повыситься.</li>
              <li>Если темп комфортный, уровень может сохраниться.</li>
              <li>Если было много ошибок или потребовалось больше времени, уровень может снизиться.</li>
            </ul>
            <p class="help-note">Уровень каждой игры меняется отдельно. Не нужно стремиться пройти упражнение как можно быстрее — выбирайте удобный темп.</p>
          </section>

          <section class="help-section" id="help-progress">
            <h3><span aria-hidden="true">📊</span> Результаты и прогресс</h3>
            <p>
              После игры показываются затраченное время, количество ошибок и изменение
              уровня сложности. На главном экране находится график успешности за последние
              семь дней и счётчик дней подряд с тренировками.
            </p>
            <p>
              Результаты сохраняются автоматически. Для продолжения тренировок не нужно
              создавать логин или пароль.
            </p>
          </section>

          <section class="help-section help-section--offline" id="help-offline">
            <h3><span aria-hidden="true">📶</span> Работа без интернета</h3>
            <p>
              После первого открытия приложения при подключении к сети основные файлы
              и задания сохраняются на устройстве. После этого упражнения можно выполнять
              и без интернета.
            </p>
            <p>
              Результаты раундов сохраняются на устройстве. Когда соединение восстановится,
              приложение сможет отправить накопленные результаты на сервер.
            </p>
            <p class="help-note">Не очищайте данные сайта или приложения в браузере: вместе с ними может удалиться сохранённый локальный прогресс.</p>
          </section>
        </div>

        <footer class="help-dialog__footer">
          <span>«Ясный Ум» · Тренируйтесь в удобном темпе</span>
          <button class="btn btn-primary help-done-btn" type="button">Понятно</button>
        </footer>
      </div>
    `;

    homeHeader.appendChild(openButton);
    document.body.appendChild(dialog);

    const closeButton = dialog.querySelector(".help-close-btn");
    const doneButton = dialog.querySelector(".help-done-btn");

    function Help() {
      if (typeof dialog.showModal === "function" && !dialog.open) {
        dialog.showModal();
        closeButton.focus();
      }
    }

    function closeHelp() {
      if (dialog.open) dialog.close();
    }

    openButton.addEventListener("click", Help);
    closeButton.addEventListener("click", closeHelp);
    doneButton.addEventListener("click", closeHelp);

    // Закрытие по нажатию на затемнённую область вокруг окна.
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) closeHelp();
    });

    // Перехватываем Escape до стандартного действия Safari.
    // В macOS Safari один Escape может одновременно закрыть dialog
    // и вывести окно браузера из полноэкранного режима.
    // Отменяем браузерное действие и закрываем только справку.
    window.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !dialog.open) return;

      event.preventDefault();
      event.stopImmediatePropagation();
      closeHelp();
    }, true);

    // Дополнительная защита для браузеров, которые инициируют
    // закрытие через нативное событие cancel у элемента dialog.
    dialog.addEventListener("cancel", (event) => {
      if (event.cancelable) event.preventDefault();
      closeHelp();
    });

    // Возвращаем фокус на кнопку после закрытия справки.
    dialog.addEventListener("close", () => openButton.focus());

    // Публичный интерфейс: Help() открывает справку из любого другого модуля.
    window.Help = Help;
    window.BrainHelp = {
      open: Help,
      close: closeHelp
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeHelp, { once: true });
  } else {
    initializeHelp();
  }
})();
