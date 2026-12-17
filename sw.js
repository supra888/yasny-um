/*
 * Service Worker приложения «Ясный Ум».
 * Кэширует оболочку приложения и задания, чтобы интерфейс и игры
 * могли открываться без подключения к интернету.
 *
 * При изменении списка ресурсов или их содержимого увеличивайте номер версии.
 */

const CACHE_PREFIX = "yasny-um";
const SHELL_CACHE = `${CACHE_PREFIX}-shell-v6`;
const DATA_CACHE = `${CACHE_PREFIX}-data-v1`;

const APP_SHELL = [
  "/",
  "/static/styles.css",
  "/static/app.js",
  "/static/games.js",
  "/static/manifest.json",
  "/static/icon-192.png",
  "/static/icon-512.png",
  "/static/help.css",
  "/static/help.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const shellCache = await caches.open(SHELL_CACHE);

    // Основные файлы обязательны: при ошибке установки лучше не активировать
    // неполную оболочку приложения.
    await shellCache.addAll(APP_SHELL);

    // Кэшируем задания заранее. Если API временно недоступно, установка
    // Service Worker всё равно завершается успешно: у игры есть резервный набор.
    try {
      const response = await fetch("/api/quests", { cache: "no-store" });
      if (response.ok) {
        const dataCache = await caches.open(DATA_CACHE);
        await dataCache.put("/api/quests", response.clone());
      }
    } catch (error) {
      console.warn("Не удалось предварительно загрузить задания:", error);
    }

    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const expectedCaches = [SHELL_CACHE, DATA_CACHE];
    const cacheNames = await caches.keys();

    await Promise.all(
      cacheNames
        .filter((name) => name.startsWith(CACHE_PREFIX) && !expectedCaches.includes(name))
        .map((name) => caches.delete(name))
    );

    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Не перехватываем POST-запросы синхронизации, внешние запросы и другие методы.
  // При отсутствии сети app.js сохраняет логи в localStorage.
  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }

  // Задания: сначала отдаём кэш (без ожидания сети), затем обновляем его в фоне.
  if (url.pathname === "/api/quests") {
    const updatePromise = (async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const dataCache = await caches.open(DATA_CACHE);
          await dataCache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        return null;
      }
    })();

    event.waitUntil(updatePromise.then(() => undefined));
    event.respondWith((async () => {
      const dataCache = await caches.open(DATA_CACHE);
      const cachedResponse = await dataCache.match(request);

      if (cachedResponse) {
        return cachedResponse;
      }

      const networkResponse = await updatePromise;
      if (networkResponse) {
        return networkResponse;
      }

      return new Response(
        JSON.stringify({ detail: "Задания недоступны без сети. Используйте резервный набор." }),
        {
          status: 503,
          headers: { "Content-Type": "application/json; charset=utf-8" }
        }
      );
    })());
    return;
  }

  // При навигации сразу возвращаем закэшированную главную страницу.
  if (request.mode === "navigate" && url.pathname === "/") {
    event.respondWith((async () => {
      const shellCache = await caches.open(SHELL_CACHE);
      const cachedPage = await shellCache.match("/");
      if (cachedPage) {
        return cachedPage;
      }

      try {
        const response = await fetch(request);
        if (response.ok) {
          await shellCache.put("/", response.clone());
        }
        return response;
      } catch (error) {
        return new Response("Приложение пока не было сохранено для офлайн-работы. Подключитесь к интернету и откройте его ещё раз.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      }
    })());
    return;
  }

  // Статические ресурсы: cache-first — интерфейс не ждёт медленную сеть.
  if (url.pathname.startsWith("/static/")) {
    event.respondWith((async () => {
      const shellCache = await caches.open(SHELL_CACHE);
      const cachedResource = await shellCache.match(request);
      if (cachedResource) {
        return cachedResource;
      }

      try {
        const response = await fetch(request);
        if (response.ok) {
          await shellCache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        return new Response("Ресурс недоступен офлайн.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      }
    })());
  }
});
