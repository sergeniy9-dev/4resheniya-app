import { restoreWorkspace, STORAGE_KEY } from './workspaceModel.js';

export const PREVIOUS_KEY = STORAGE_KEY + '.previous';
export const RECOVERY_KEY = STORAGE_KEY + '.recovery';
const DATABASE_NAME = STORAGE_KEY + '.large-projects';
const STORE_NAME = 'workspace';

function isValidWorkspace(raw) {
  if (typeof raw !== 'string') return false;
  try { restoreWorkspace(raw); return true; }
  catch { return false; }
}

export function workspaceSaveErrorMessage(error) {
  const backup='Изменения остаются в открытой вкладке. Скачайте JSON перед перезагрузкой.';
  if(error?.name==='QuotaExceededError')return 'Не хватает места в хранилище браузера. '+backup;
  if(error?.name==='SecurityError')return 'Браузер запретил доступ к локальному хранилищу. '+backup;
  const detail=typeof error?.message==='string'?error.message.slice(0,400):'Неизвестная ошибка';
  return 'Не удалось сохранить проект: '+detail+'. '+backup;
}

// If a backup write fails, the current main save stays untouched.
// Storage exceptions deliberately propagate so callers can show an unsaved state.
export function saveWorkspaceSafely(storage, next, { preserveRecovery = false } = {}) {
  const normalized = restoreWorkspace(JSON.stringify(next));
  saveWorkspaceText(storage, JSON.stringify(normalized), preserveRecovery);
  return normalized;
}

function saveWorkspaceText(storage, raw, preserveRecovery) {
  const previous = storage.getItem(STORAGE_KEY);
  if (previous === raw) return;
  if (previous !== null) {
    const valid = isValidWorkspace(previous);
    if ((!valid || preserveRecovery) && storage.getItem(RECOVERY_KEY) === null) storage.setItem(RECOVERY_KEY, previous);
    if (valid) storage.setItem(PREVIOUS_KEY, previous);
  }
  storage.setItem(STORAGE_KEY, raw);
}

function readStoredWorkspace(storage, key) {
  const raw = storage.getItem(key);
  return raw === null ? null : restoreWorkspace(raw);
}
export const readPreviousWorkspace = storage => readStoredWorkspace(storage, PREVIOUS_KEY);
export const readRecoveryWorkspace = storage => readStoredWorkspace(storage, RECOVERY_KEY);

function openWorkspaceDatabase(indexedDB, databaseName) {
  return new Promise((resolve, reject) => {
    if (!indexedDB) {
      reject(new Error('IndexedDB недоступна.'));
      return;
    }
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Доступ к хранилищу больших проектов заблокирован другой вкладкой.'));
    request.onsuccess = () => resolve(request.result);
  });
}

async function withIndexedWorkspace(indexedDB, databaseName, mode, visit) {
  const database = await openWorkspaceDatabase(indexedDB, databaseName);
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode);
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(STORAGE_KEY);
      let result;
      let failure;
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(failure || transaction.error || new Error('Запись проекта прервана.'));
      request.onsuccess = () => {
        try {
          const outcome = visit(request.result || null);
          result = outcome.result;
          if (outcome.snapshot) store.put(outcome.snapshot, STORAGE_KEY);
        } catch (error) {
          failure = error;
          transaction.abort();
        }
      };
    });
  } finally { database.close(); }
}

function readLegacySnapshot(storage) {
  try {
    const legacy = storage();
    return {
      current: legacy.getItem(STORAGE_KEY),
      previous: legacy.getItem(PREVIOUS_KEY),
      recovery: legacy.getItem(RECOVERY_KEY),
    };
  } catch { return { current: null, previous: null, recovery: null }; }
}

function nextSnapshot(prior, raw, preserveRecovery) {
  if (prior.current === raw) return prior;
  const valid = isValidWorkspace(prior.current);
  return {
    current: raw,
    savedAt: Date.now(),
    previous: valid ? prior.current : prior.previous,
    recovery: prior.recovery ?? ((!valid || preserveRecovery) ? prior.current : null),
  };
}

export function createWorkspacePersistence({
  getStorage = () => globalThis.localStorage,
  getIndexedDB = () => globalThis.indexedDB,
  databaseName = DATABASE_NAME,
} = {}) {
  let pending = Promise.resolve();
  let usesIndexedDb = false;
  // Keep the migration and IndexedDB backup in the same transaction. The old
  // localStorage copy stays available even if writing the larger snapshot fails.
  const access = async (mode, visit) => withIndexedWorkspace(getIndexedDB(), databaseName, mode, visit);
  const save = async (next, { preserveRecovery = false } = {}) => {
    const workspace = restoreWorkspace(JSON.stringify(next));
    const raw = JSON.stringify(workspace);
    const operation = pending.then(async () => {
      let enteredTransaction = false;
      try {
        return await access('readwrite', existing => {
          enteredTransaction = true;
          let prior = existing;
          if (!existing) {
            try {
              saveWorkspaceText(getStorage(), raw, preserveRecovery);
              return { result: { workspace, backend: 'localStorage', savedAt: Date.now() } };
            } catch (error) {
              if (!['QuotaExceededError', 'SecurityError', 'NS_ERROR_DOM_QUOTA_REACHED'].includes(error?.name)) throw error;
              prior = readLegacySnapshot(getStorage);
            }
          } else {
            usesIndexedDb = true;
          }
          const snapshot = nextSnapshot(prior, raw, preserveRecovery);
          return { snapshot, result: { workspace, backend: 'indexeddb', savedAt: snapshot.savedAt } };
        }).then(result => {
          if (result.backend === 'indexeddb') usesIndexedDb = true;
          return result;
        });
      } catch (error) {
        if (enteredTransaction || usesIndexedDb) throw error;
        saveWorkspaceText(getStorage(), raw, preserveRecovery);
        return { workspace, backend: 'localStorage', savedAt: Date.now() };
      }
    });
    pending = operation.catch(() => {});
    return operation;
  };
  const load = async () => {
    await pending;
    const snapshot = await access('readonly', snapshot => ({ result: snapshot }));
    if (!snapshot) return null;
    usesIndexedDb = true;
    const { current: raw, savedAt } = snapshot;
    return { workspace: restoreWorkspace(raw), raw, backend: 'indexeddb', savedAt };
  };
  const readBackup = async key => {
    await pending;
    const field = key === PREVIOUS_KEY ? 'previous' : 'recovery';
    const archived = await access('readonly', snapshot => ({ result: snapshot?.[field] ?? null })).catch(() => null);
    return archived ?? getStorage().getItem(key);
  };
  return { save, load, readBackup };
}

export const readBrowserWorkspaceBackup = key => createWorkspacePersistence().readBackup(key);

export function downloadRawBackup(raw, filename = '4solutions-vision-recovery.json') {
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function downloadWorkspaceBackup(workspace) {
  // Export the live draft even if browser storage has failed.
  downloadRawBackup(JSON.stringify(workspace, null, 2), '4solutions-vision-' + new Date().toISOString().slice(0, 10) + '.json');
}
