'use client';

import { forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { Spinner } from './spinner';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-accent-fg shadow-glow',
  secondary: 'border border-border bg-surface text-fg hover:bg-surface-2',
  ghost: 'text-accent hover:bg-accent-soft',
  danger: 'bg-danger text-white',
};

const SIZES: Record<Size, string> = {
  sm: 'px-3 py-2 text-[13px] rounded-control',
  md: 'px-4 py-3 text-[15px] rounded-control',
  lg: 'px-5 py-3.5 text-base rounded-control w-full',
};

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { variant = 'primary', size = 'md', loading, className, children, disabled, ...rest },
    ref,
  ) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'tap inline-flex items-center justify-center gap-2 font-semibold',
        'disabled:pointer-events-none disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  ),
);
Button.displayName = 'Button';
