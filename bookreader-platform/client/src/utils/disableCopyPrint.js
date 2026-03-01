export const disableContextMenu = (e) => {
  e.preventDefault();
  return false;
};

export const disableKeyboardShortcuts = (e) => {
  // Ctrl+S, Ctrl+P, Ctrl+Shift+I, F12
  if (
    (e.ctrlKey && (e.key === 's' || e.key === 'p')) ||
    (e.ctrlKey && e.shiftKey && e.key === 'I') ||
    e.key === 'F12'
  ) {
    e.preventDefault();
    return false;
  }
};

export const attachSecurityListeners = () => {
  document.addEventListener('contextmenu', disableContextMenu);
  document.addEventListener('keydown', disableKeyboardShortcuts);
};

export const detachSecurityListeners = () => {
  document.removeEventListener('contextmenu', disableContextMenu);
  document.removeEventListener('keydown', disableKeyboardShortcuts);
};
