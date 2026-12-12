'use client';

import { forwardRef, useId } from 'react';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/icon';

const PICKER_TYPES = new Set(['date', 'time', 'datetime-local', 'month', 'week']);

/** showPicker() throws if the browser will not honour it; that is not an error. */
function openPicker(el: HTMLInputElement) {
  try {
    (el as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
  } catch {
    /* the native icon still works */
  }
}

type Base = {
  label?: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
};

export const Input = forwardRef<
  HTMLInputElement,
  Base & React.InputHTMLAttributes<HTMLInputElement>
>(({ label, hint, error, className, id, required, ...rest }, ref) => {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={fieldId} className="label">
          {label}
          {required && <span className="text-danger"> *</span>}
        </label>
      )}
      <input
        ref={ref}
        id={fieldId}
        required={required}
        aria-invalid={!!error}
        aria-describedby={error ? `${fieldId}-err` : hint ? `${fieldId}-hint` : undefined}
        className={cn('field', error && 'border-danger', className)}
        {...rest}
        onClick={(e) => {
          // The native calendar only opens from its small icon. Opening it
          // from anywhere in the field is what people expect, and it is the
          // difference between a usable date field on a phone and a fiddly one.
          if (PICKER_TYPES.has(rest.type ?? '')) openPicker(e.currentTarget);
          rest.onClick?.(e);
        }}
      />
      {error ? (
        <p id={`${fieldId}-err`} className="mt-1.5 text-[13px] text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fieldId}-hint`} className="mt-1.5 text-[13px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
Input.displayName = 'Input';

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  Base & React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ label, hint, error, className, id, required, ...rest }, ref) => {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={fieldId} className="label">
          {label}
          {required && <span className="text-danger"> *</span>}
        </label>
      )}
      <textarea
        ref={ref}
        id={fieldId}
        required={required}
        aria-invalid={!!error}
        className={cn('field min-h-[88px] resize-y', error && 'border-danger', className)}
        {...rest}
      />
      {error ? (
        <p className="mt-1.5 text-[13px] text-danger">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-[13px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
});
Textarea.displayName = 'Textarea';

export const Select = forwardRef<
  HTMLSelectElement,
  Base & React.SelectHTMLAttributes<HTMLSelectElement>
>(({ label, hint, error, className, id, children, required, ...rest }, ref) => {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={fieldId} className="label">
          {label}
          {required && <span className="text-danger"> *</span>}
        </label>
      )}
      <div className="relative">
        <select
          ref={ref}
          id={fieldId}
          required={required}
          aria-invalid={!!error}
          className={cn('field-select', error && 'border-danger', className)}
          {...rest}
        >
          {children}
        </select>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
        >
          <Icon name="chevron-down" size={16} />
        </span>
      </div>
      {error ? (
        <p className="mt-1.5 text-[13px] text-danger">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-[13px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
});
Select.displayName = 'Select';

export function Toggle({
  checked,
  onChange,
  label,
  hint,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-center justify-between gap-4 py-1',
        disabled && 'pointer-events-none opacity-50',
      )}
    >
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="block text-[13px] text-muted">{hint}</span>}
      </span>
      <span className="relative inline-flex shrink-0">
        <input
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span
          className={cn(
            'block h-6 w-11 rounded-pill transition-colors',
            checked ? 'bg-accent' : 'bg-border',
          )}
        />
        <span
          className={cn(
            'pointer-events-none absolute top-0.5 left-0.5 block h-5 w-5 rounded-full bg-white shadow transition-transform',
            checked && 'translate-x-5',
          )}
        />
      </span>
    </label>
  );
}
