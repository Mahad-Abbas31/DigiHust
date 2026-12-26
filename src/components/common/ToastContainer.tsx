import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title?: string;
  message: string;
  duration?: number;
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  const isPortal =
    typeof window !== 'undefined' &&
    (window.location.pathname.startsWith('/portal') ||
      document.body.classList.contains('dh-portal-body'));

  return (
    <div
      className={`fixed bottom-5 right-5 z-[9999] flex flex-col space-y-3 max-w-sm w-full pointer-events-none px-4 sm:px-0 ${
        isPortal ? 'dh-portal-overlay-scope' : ''
      }`}
    >
      <AnimatePresence>
        {toasts.map((t) => {
          const isSuccess = t.type === 'success';
          const isError = t.type === 'error';
          const isWarning = t.type === 'warning';

          /* @public-toast-start */
          const publicIcon = isSuccess ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          ) : isError ? (
            <AlertCircle className="w-5 h-5 text-rose-400 flex-shrink-0" />
          ) : isWarning ? (
            <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0" />
          ) : (
            <Info className="w-5 h-5 text-[var(--brand-teal)] flex-shrink-0" />
          );

          const publicBorderColor = isSuccess
            ? 'border-emerald-500/30 bg-emerald-950/90 text-emerald-100'
            : isError
            ? 'border-rose-500/30 bg-rose-950/90 text-rose-100'
            : isWarning
            ? 'border-amber-500/30 bg-amber-950/90 text-amber-100'
            : 'border-[var(--brand-teal)]/30 bg-[#022B3A]/95 text-white';
          /* @public-toast-end */

          const portalIcon = isSuccess ? (
            <CheckCircle2 className="w-5 h-5 text-[var(--p-status-active)] flex-shrink-0" />
          ) : isError ? (
            <AlertCircle className="w-5 h-5 text-[var(--p-status-danger)] flex-shrink-0" />
          ) : isWarning ? (
            <AlertTriangle className="w-5 h-5 text-[var(--p-status-locked)] flex-shrink-0" />
          ) : (
            <Info className="w-5 h-5 text-[var(--p-accent-text)] flex-shrink-0" />
          );

          const icon = isPortal ? portalIcon : publicIcon;

          const portalToneClass = isSuccess
            ? 'dh-portal-toast--success'
            : isError
            ? 'dh-portal-toast--error'
            : isWarning
            ? 'dh-portal-toast--warning'
            : '';

          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 15, scale: 0.95 }}
              transition={{ duration: 0.25 }}
              className={`pointer-events-auto p-4 rounded-2xl border shadow-2xl flex items-start space-x-3.5 ${
                isPortal
                  ? `dh-portal-toast bg-[var(--p-surface)] text-[var(--p-text)] border-[var(--p-border)] ${portalToneClass}`
                  : `backdrop-blur-md ${publicBorderColor}`
              }`}
            >
              <div className="mt-0.5">{icon}</div>
              <div className="flex-1 min-w-0">
                {t.title && (
                  <h4 className="text-xs font-bold uppercase tracking-wider mb-0.5 opacity-90">
                    {t.title}
                  </h4>
                )}
                <p className="text-xs sm:text-sm font-medium leading-snug break-words">
                  {t.message}
                </p>
              </div>
              <button
                onClick={() => onDismiss(t.id)}
                className="p-1 rounded-lg hover:bg-white/10 text-current opacity-70 hover:opacity-100 transition-colors cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
