import React, { useEffect } from 'react';
import { X, AlertCircle, CheckCircle2 } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap shrink-0 transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E13C40]',
        variant === 'primary' && 'bg-[#E13C40] text-white hover:bg-[#CC3135]',
        variant === 'secondary' && 'bg-[#F5F5F7] text-[#0B0B0D] hover:bg-white',
        variant === 'outline' && 'border border-white/15 text-[#F5F5F7] bg-transparent hover:bg-white/[0.06]',
        variant === 'ghost' && 'text-[#A4A4B2] hover:text-[#F5F5F7] hover:bg-white/[0.06]',
        variant === 'danger' && 'bg-[#3B181A] text-[#F59A9D] border border-[#E13C40]/40 hover:bg-[#4F1F22]',
        size === 'sm' && 'text-xs px-3 py-1.5 min-h-[34px]',
        size === 'md' && 'text-sm px-4 py-2 min-h-[40px]',
        size === 'lg' && 'text-sm font-semibold px-6 py-2.5 min-h-[44px]',
        className
      )}
      {...props}
    />
  );
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'w-full rounded-md bg-[#111115] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F5F7] placeholder:text-[#71717E] focus:outline-none focus:border-[#E13C40] transition-colors',
        className
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-md bg-[#111115] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F5F7] placeholder:text-[#71717E] focus:outline-none focus:border-[#E13C40] transition-colors',
        className
      )}
      {...props}
    />
  );
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'w-full rounded-md bg-[#111115] border border-white/[0.12] px-3 py-2.5 text-sm text-[#F5F5F7] focus:outline-none focus:border-[#E13C40] transition-colors',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn('block text-xs font-medium text-[#A4A4B2] mb-1.5', className)}
      {...props}
    />
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Dialog'}
    >
      <div
        className={cn(
          'relative w-full max-h-[90vh] overflow-y-auto rounded-lg bg-[#141418] border border-white/[0.1] p-6',
          maxWidth
        )}
      >
        {(title || subtitle) && (
          <div className="flex items-start justify-between gap-4 mb-5 pb-4 border-b border-white/[0.08]">
            <div>
              {title && <h2 className="text-lg font-display font-semibold text-[#F5F5F7]">{title}</h2>}
              {subtitle && <p className="text-sm text-[#A4A4B2] mt-1">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="p-1.5 rounded-md text-[#A4A4B2] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}
        {!title && !subtitle && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="absolute top-4 right-4 z-10 p-1.5 rounded-md text-[#A4A4B2] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
      <p className="text-sm text-[#A4A4B2] leading-relaxed mb-6">{message}</p>
      <div className="flex items-center justify-end gap-3">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function ToastBanner({
  toast,
  onDismiss,
}: {
  toast: { type: 'success' | 'error'; message: string } | null;
  onDismiss: () => void;
}) {
  if (!toast) return null;
  return (
    <div
      role="status"
      className={cn(
        'fixed bottom-5 right-5 z-[60] flex items-center gap-3 rounded-lg border px-4 py-3 text-sm max-w-md',
        toast.type === 'success'
          ? 'bg-[#141A16] border-[#2E5A3C] text-[#D8F3E0]'
          : 'bg-[#1E1415] border-[#6E2A2E] text-[#FAD1D3]'
      )}
    >
      {toast.type === 'success' ? (
        <CheckCircle2 className="w-4 h-4 text-[#6FCF97] shrink-0" />
      ) : (
        <AlertCircle className="w-4 h-4 text-[#E13C40] shrink-0" />
      )}
      <span className="leading-snug">{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-1 text-[#A4A4B2] hover:text-white cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
