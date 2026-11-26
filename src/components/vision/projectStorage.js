import { restoreWorkspace, STORAGE_KEY } from './workspaceModel.js';

export const PREVIOUS_KEY = STORAGE_KEY + '.previous';
export const RECOVERY_KEY = STORAGE_KEY + '.recovery';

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
  const raw = JSON.stringify(normalized);
  const previous = storage.getItem(STORAGE_KEY);
  if (previous === raw) return normalized;
  if (previous !== null) {
    let valid = false;
    try { restoreWorkspace(previous); valid = true; } catch { /* Keep unparseable data for recovery. */ }
    if ((!valid || preserveRecovery) && storage.getItem(RECOVERY_KEY) === null) storage.setItem(RECOVERY_KEY, previous);
    if (valid) storage.setItem(PREVIOUS_KEY, previous);
  }
  storage.setItem(STORAGE_KEY, raw);
  return normalized;
}

function readStoredWorkspace(storage, key) {
  const raw = storage.getItem(key);
  return raw === null ? null : restoreWorkspace(raw);
}
export const readPreviousWorkspace = storage => readStoredWorkspace(storage, PREVIOUS_KEY);
export const readRecoveryWorkspace = storage => readStoredWorkspace(storage, RECOVERY_KEY);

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
