import React from 'react';
import { CheckCircle2, Trash2, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  type: 'success' | 'delete';
  title: string;
  description: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const isDelete = toast.type === 'delete';

  return (
    <div
      className="no-print fixed bottom-5 right-5 z-50 w-full max-w-sm px-4 sm:px-0"
      role="status"
      aria-live="polite"
    >
      <div
        className={`flex items-start gap-3 rounded-2xl border bg-white p-4 shadow-[0_12px_30px_-8px_rgba(16,185,129,0.2)] transition-all duration-200 ${
          isDelete ? 'border-slate-200' : 'border-emerald-200'
        }`}
      >
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
            isDelete
              ? 'bg-red-50 text-red-600'
              : 'bg-emerald-50 text-emerald-600'
          }`}
        >
          {isDelete ? (
            <Trash2 className="h-4 w-4" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-[#0F2942]">{toast.title}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
            {toast.description}
          </p>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          aria-label="Tutup notifikasi"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
