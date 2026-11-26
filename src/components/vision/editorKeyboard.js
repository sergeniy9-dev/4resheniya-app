export function isEditingTarget(target) {
  return Boolean(
    target?.closest?.(
      'input,textarea,select,[contenteditable="true"]'
    )
  );
}

export function isDeleteKey(event) {
  return (
    event.key === 'Delete' ||
    event.key === 'Backspace'
  );
}

export function isCommandKey(event, code) {
  return Boolean((event.ctrlKey || event.metaKey) && event.code === code);
}

export function isUndoShortcut(event) {
  return isCommandKey(event, 'KeyZ') && !event.shiftKey;
}

export function isRedoShortcut(event) {
  return isCommandKey(event, 'KeyY') || (isCommandKey(event, 'KeyZ') && event.shiftKey);
}
