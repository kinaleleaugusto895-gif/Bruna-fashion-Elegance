import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useStore();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)]"
    >
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#E7CB8F] shrink-0" />
          ) : t.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-[#F09BBF] shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-[#D4AF6A] shrink-0" />
          );
        const borderClass =
          t.type === 'error'
            ? 'border-[#9E2A5C]/60 bg-[#1B0E14]'
            : 'border-[#D4AF6A]/45 bg-[#14100C]';

        return (
          <div
            key={t.id}
            role="status"
            className={`flex items-start gap-2.5 px-4 py-3 border shadow-2xl rounded-lg text-sm text-[#F5EFE6] ${borderClass}`}
          >
            <span className="mt-0.5">{icon}</span>
            <p className="flex-1 leading-snug">{t.text}</p>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-[#C8BDA9]/70 hover:text-white cursor-pointer"
              aria-label="Fechar notificação"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
