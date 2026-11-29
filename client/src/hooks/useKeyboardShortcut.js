import { useEffect } from 'react';

/**
 * Universal Keyboard Shortcut Hook
 * Handles platform modifier differences (Cmd on macOS vs Ctrl on Windows/Linux).
 * Ignores triggers when focus is currently inside editable text inputs/textareas
 * unless ignoreInputs is explicitly set to false.
 */
export function useKeyboardShortcut({
  key,
  ctrlOrCmd = false,
  alt = false,
  shift = false,
  onTrigger,
  enabled = true,
  ignoreInputs = true,
}) {
  useEffect(() => {
    if (!enabled || !onTrigger) return;

    const handleKeyDown = (e) => {
      // Check if target is an active input/textarea/contenteditable
      if (ignoreInputs) {
        const activeTag = document.activeElement?.tagName?.toLowerCase();
        const isEditable = document.activeElement?.isContentEditable;
        if (
          ['input', 'textarea', 'select'].includes(activeTag) ||
          isEditable
        ) {
          return;
        }
      }

      // Check key match
      if (e.key?.toLowerCase() !== key.toLowerCase()) {
        return;
      }

      // Check modifier combinations
      const isMac = typeof window !== 'undefined' && navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const modifierPressed = isMac ? e.metaKey : e.ctrlKey;

      if (ctrlOrCmd && !modifierPressed) return;
      if (!ctrlOrCmd && (e.ctrlKey || e.metaKey)) return;
      if (alt && !e.altKey) return;
      if (!alt && e.altKey) return;
      if (shift && !e.shiftKey) return;
      if (!shift && e.shiftKey) return;

      e.preventDefault();
      onTrigger(e);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [key, ctrlOrCmd, alt, shift, onTrigger, enabled, ignoreInputs]);
}
