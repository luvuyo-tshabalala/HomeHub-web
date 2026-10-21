import React, { createContext, useContext, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext();

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(({ message, type = 'success', title = '', duration = 4000 }) => {
    const id = Date.now() + Math.random().toString(36).substring(2, 9);
    const newToast = { id, message, type, title };
    setToasts((prev) => [...prev, newToast]);

    if (duration > 0) {
      setTimeout(() => {
        removeToast(id);
      }, duration);
    }
    return id;
  }, [removeToast]);

  const showSuccess = useCallback((message, title = 'Success') => {
    return addToast({ message, type: 'success', title });
  }, [addToast]);

  const showWarning = useCallback((message, title = 'Attention') => {
    return addToast({ message, type: 'warning', title });
  }, [addToast]);

  const showError = useCallback((message, title = 'Error') => {
    return addToast({ message, type: 'error', title });
  }, [addToast]);

  const showInfo = useCallback((message, title = 'Info') => {
    return addToast({ message, type: 'info', title });
  }, [addToast]);

  return (
    <ToastContext.Provider value={{ addToast, removeToast, showSuccess, showWarning, showError, showInfo }}>
      {children}
      {/* Global Floating Toast Container */}
      <aside 
        aria-label="Notification alerts"
        style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          zIndex: 99999,
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          maxWidth: '380px',
          width: 'calc(100vw - 40px)',
          pointerEvents: 'none',
        }}
      >
        <AnimatePresence>
          {toasts.map((toast) => {
            const isSuccess = toast.type === 'success';
            const isWarning = toast.type === 'warning';
            const isError = toast.type === 'error';

            const accentColor = isSuccess 
              ? '#2E7D32' 
              : isWarning 
              ? '#FB8C00' 
              : isError 
              ? '#EF4444' 
              : '#42A5F5';

            const IconComponent = isSuccess 
              ? CheckCircle2 
              : isWarning 
              ? AlertTriangle 
              : isError 
              ? AlertCircle 
              : Info;

            return (
              <motion.div
                key={toast.id}
                role="status"
                aria-live="polite"
                initial={{ opacity: 0, y: -20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -15, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                style={{
                  pointerEvents: 'auto',
                  backgroundColor: 'var(--bg-surface, #FFFFFF)',
                  color: 'var(--text-primary, #212121)',
                  borderRadius: '12px',
                  padding: '12px 14px',
                  boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
                  border: `1px solid var(--border-color, #E2E8F0)`,
                  borderLeft: `5px solid ${accentColor}`,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '12px',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                <div style={{ color: accentColor, flexShrink: 0, marginTop: '2px' }}>
                  <IconComponent size={20} />
                </div>
                <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                  {toast.title && (
                    <div style={{ 
                      fontSize: '13px', 
                      fontWeight: 700, 
                      color: 'var(--text-primary, #212121)', 
                      marginBottom: '2px' 
                    }}>
                      {toast.title}
                    </div>
                  )}
                  <div style={{ 
                    fontSize: '13px', 
                    color: 'var(--text-secondary, #757575)', 
                    lineHeight: '1.4', 
                    wordBreak: 'break-word' 
                  }}>
                    {toast.message}
                  </div>
                </div>
                <button
                  onClick={() => removeToast(toast.id)}
                  aria-label="Dismiss notification"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-secondary, #757575)',
                    cursor: 'pointer',
                    padding: '2px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '4px',
                    transition: 'color 0.15s ease',
                  }}
                >
                  <X size={16} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </aside>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

export default ToastContext;

