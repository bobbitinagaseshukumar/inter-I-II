import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(({
    type = 'info', // 'success' | 'error' | 'warning' | 'info'
    title,
    message,
    duration = 4000,
  }) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
    const newToast = { id, type, title, message, duration };

    setToasts((prev) => [...prev, newToast]);

    if (duration > 0) {
      setTimeout(() => {
        removeToast(id);
      }, duration);
    }
    return id;
  }, [removeToast]);

  const toast = useMemo(() => ({
    success: (message, title = 'Success') => addToast({ type: 'success', title, message }),
    error: (message, title = 'Error') => addToast({ type: 'error', title, message, duration: 6000 }),
    warning: (message, title = 'Warning') => addToast({ type: 'warning', title, message, duration: 5000 }),
    info: (message, title = 'Notice') => addToast({ type: 'info', title, message }),
    custom: addToast,
    dismiss: removeToast,
  }), [addToast, removeToast]);

  const icons = {
    success: <CheckCircle2 className="w-5 h-5 text-[#21865B] flex-shrink-0" />,
    error: <AlertCircle className="w-5 h-5 text-[#C84C4C] flex-shrink-0" />,
    warning: <AlertTriangle className="w-5 h-5 text-[#C58A28] flex-shrink-0" />,
    info: <Info className="w-5 h-5 text-[#3277A8] flex-shrink-0" />,
  };

  const borderColors = {
    success: 'border-l-4 border-l-[#21865B]',
    error: 'border-l-4 border-l-[#C84C4C]',
    warning: 'border-l-4 border-l-[#C58A28]',
    info: 'border-l-4 border-l-[#3277A8]',
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}

      {/* Toast Notification Container */}
      <div
        aria-live="polite"
        className="fixed top-4 right-4 z-[1600] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`
              pointer-events-auto bg-white rounded-lg shadow-lg border border-[#E1E7EC]
              p-3.5 flex items-start gap-3 transition-all transform animate-in slide-in-from-top-2 duration-150
              ${borderColors[t.type] || borderColors.info}
            `}
          >
            {icons[t.type] || icons.info}
            <div className="flex-1 min-w-0">
              {t.title && (
                <h5 className="text-xs font-bold text-[#172B3A] tracking-tight">{t.title}</h5>
              )}
              <p className="text-xs text-[#627386] mt-0.5 leading-relaxed break-words">{t.message}</p>
            </div>
            <button
              type="button"
              onClick={() => removeToast(t.id)}
              className="text-[#8898AA] hover:text-[#172B3A] focus:outline-none p-0.5"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    // Graceful fallback if invoked outside ToastProvider
    return {
      success: (msg) => console.log('[Toast:Success]', msg),
      error: (msg) => console.error('[Toast:Error]', msg),
      warning: (msg) => console.warn('[Toast:Warning]', msg),
      info: (msg) => console.info('[Toast:Info]', msg),
      custom: () => {},
      dismiss: () => {},
    };
  }
  return context;
};

export default ToastContext;
