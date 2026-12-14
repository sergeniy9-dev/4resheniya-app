// Синхронизация с серверным хранилищем проекта.
//
// Идея: проект уровня лежит файлом на локальном сервере. Приложение при старте
// спрашивает сервер: если проект там есть — он открывается вместо localStorage;
// любые сохранения дополнительно уходят на сервер. Тогда правки на сервере
// видны в браузере простым обновлением страницы, без скачивания JSON и импорта.
//
// Синхронизация не ломает локальное хранение: localStorage остаётся как быстрый
// слой и офлайн-копия. Сервер — источник для рабочих правок.

export const STORE_URL = (() => {
  // Адрес сервера хранилища. Совпадает с scripts/vision-project-server.mjs.
  const fromEnv = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_VISION_STORE : undefined;
  const local = ['localhost','127.0.0.1','[::1]'].includes(globalThis.location?.hostname);
  return (fromEnv || (local ? 'http://127.0.0.1:5392' : '')).replace(/\/$/, '');
})();

const TIMEOUT_MS = 4000;

async function request(path, options = {}) {
  if (!STORE_URL) throw new Error('Сервер проектов не настроен.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${STORE_URL}${path}`, { ...options, signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

// Состояние сервера: есть ли проект и когда обновлён.
export async function storeHealth() {
  if (!STORE_URL) return { online:false, reason:'Проекты сохраняются в этом браузере.' };
  try {
    const response = await request('/health');
    if (!response.ok) return { online: false, reason: `HTTP ${response.status}` };
    const data = await response.json();
    return { online: true, ...data };
  } catch (error) {
    return { online: false, reason: error.name === 'AbortError' ? 'таймаут' : error.message };
  }
}

// Чтение проекта с сервера. Возвращает null, если сервер недоступен или проекта
// там нет: тогда приложение работает как раньше, на localStorage.
export async function fetchStoredProject() {
  try {
    const health = await storeHealth();
    if (!health.online || !health.hasProject) return null;
    const response = await request('/project');
    if (!response.ok) return null;
    const raw = await response.text();
    return { raw, updatedAt: health.updatedAt, bytes: health.bytes };
  } catch {
    return null;
  }
}

// Запись проекта на сервер. Ошибка не должна ломать сохранение в браузере:
// возвращается отчёт, а приложение продолжает работать локально.
export async function putStoredProject(raw) {
  try {
    const response = await request('/project', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: raw,
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      return { ok: false, reason: detail.reason || `HTTP ${response.status}` };
    }
    return { ok: true, ...(await response.json()) };
  } catch (error) {
    return { ok: false, reason: error.name === 'AbortError' ? 'таймаут' : error.message };
  }
}

// Сохранение рабочего пространства на сервер: сериализуется целиком, как JSON.
export function serializeWorkspace(workspace) {
  return JSON.stringify(workspace);
}

// Разбор ответа сервера в рабочее пространство. Поддерживаются оба формата:
// рабочее пространство с projects и одиночный проект — второй оборачивается.
export function workspaceFromStored(raw) {
  const parsed = JSON.parse(raw);
  if (parsed && parsed.projects && Object.keys(parsed.projects).length) return parsed;
  if (parsed && parsed.geometry) {
    return { version: parsed.version || 1, activePlanId: 'server-project', projects: { 'server-project': parsed } };
  }
  throw new Error('Сервер вернул структуру, которая не является проектом VISION.');
}
