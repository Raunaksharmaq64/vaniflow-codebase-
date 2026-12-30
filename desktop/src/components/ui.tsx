import type { ButtonHTMLAttributes, ReactNode } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
} from 'lucide-react';

/* -------------------------------------------------------------------------- */
/* PageHeader                                                                 */
/* -------------------------------------------------------------------------- */

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4 border-b border-vf-border pb-5">
      <div className="min-w-0">
        <h1 className="font-display text-[20px] font-semibold leading-[1.3] tracking-[-0.02em] text-vf-text-primary">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-[13px] leading-[1.5] text-vf-text-secondary">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </header>
  );
}

/* -------------------------------------------------------------------------- */
/* Panel (also exported as Card for backward compatibility)                   */
/* -------------------------------------------------------------------------- */

export type PanelVariant = 'default' | 'elevated' | 'flush';

export function Panel({
  title,
  subtitle,
  action,
  variant = 'default',
  children,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  variant?: PanelVariant;
  children: ReactNode;
  className?: string;
}) {
  const surfaceClass =
    variant === 'elevated' ? 'bg-vf-surface-elevated' : 'bg-vf-surface';
  const hasHeader = Boolean(title || subtitle || action);
  const bodyPadding = variant === 'flush' ? '' : 'p-5';

  return (
    <section
      className={`overflow-hidden rounded-[10px] border border-vf-border ${surfaceClass} ${className}`}
    >
      {hasHeader && (
        <header className="flex items-start justify-between gap-3 border-b border-vf-border px-5 py-3.5">
          <div className="min-w-0">
            {title && (
              <h2 className="font-display text-[13px] font-semibold leading-[1.4] tracking-[-0.01em] text-vf-text-primary">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-0.5 text-[12px] leading-[1.45] text-vf-text-secondary">
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={bodyPadding}>{children}</div>
    </section>
  );
}

export const Card = Panel;

/* -------------------------------------------------------------------------- */
/* Button                                                                     */
/* -------------------------------------------------------------------------- */

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

const BUTTON_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'border border-transparent bg-vf-accent-fill text-white hover:bg-vf-accent-fill-hover active:translate-y-[0.5px]',
  secondary:
    'border border-vf-border-strong bg-vf-surface-elevated text-vf-text-primary hover:bg-vf-surface-hover active:translate-y-[0.5px]',
  ghost:
    'border border-transparent bg-transparent text-vf-text-secondary hover:bg-vf-surface-hover hover:text-vf-text-primary',
  danger:
    'border border-vf-error-border bg-vf-error-soft text-vf-error hover:brightness-105',
};

const BUTTON_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-7 gap-1.5 rounded-[6px] px-2.5 text-[12px]',
  md: 'h-8.5 gap-2 rounded-[6px] px-3.5 text-[13px]',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  icon,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex shrink-0 items-center justify-center font-medium transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50 ${BUTTON_VARIANT_CLASSES[variant]} ${BUTTON_SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
      ) : (
        icon && <span className="shrink-0" aria-hidden="true">{icon}</span>
      )}
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Badge                                                                      */
/* -------------------------------------------------------------------------- */

export type BadgeTone =
  | 'neutral'
  | 'success'
  | 'warning'
  | 'danger'
  | 'error'
  | 'info'
  | 'purple'
  | 'accent'
  | 'recording'
  | 'processing'
  | 'offline';

const BADGE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'border-vf-border bg-vf-surface-elevated text-vf-text-secondary',
  offline: 'border-vf-offline-border bg-vf-offline-soft text-vf-offline',
  success: 'border-vf-success-border bg-vf-success-soft text-vf-success',
  warning: 'border-vf-warning-border bg-vf-warning-soft text-vf-warning',
  danger: 'border-vf-error-border bg-vf-error-soft text-vf-error',
  error: 'border-vf-error-border bg-vf-error-soft text-vf-error',
  info: 'border-vf-info-border bg-vf-info-soft text-vf-info',
  purple: 'border-vf-processing-border bg-vf-processing-soft text-vf-processing',
  accent: 'border-vf-processing-border bg-vf-processing-soft text-vf-accent-text',
  recording: 'border-vf-recording-border bg-vf-recording-soft text-vf-recording',
  processing: 'border-vf-processing-border bg-vf-processing-soft text-vf-processing',
};

const BADGE_DOT_CLASSES: Partial<Record<BadgeTone, string>> = {
  success: 'bg-vf-success',
  warning: 'bg-vf-warning',
  danger: 'bg-vf-error',
  error: 'bg-vf-error',
  info: 'bg-vf-info',
  recording: 'bg-vf-recording',
  processing: 'bg-vf-processing',
  offline: 'bg-vf-offline',
  accent: 'bg-vf-accent',
  purple: 'bg-vf-processing',
};

export function Badge({
  children,
  tone = 'neutral',
  dot = false,
  className = '',
}: {
  children: ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium leading-[1.2] tracking-[0.01em] ${BADGE_CLASSES[tone]} ${className}`}
    >
      {dot && (
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${BADGE_DOT_CLASSES[tone] ?? 'bg-vf-text-muted'}`}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Kbd                                                                        */
/* -------------------------------------------------------------------------- */

export function Kbd({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={`inline-flex items-center rounded-[5px] border border-vf-border-strong bg-vf-surface-elevated px-1.5 py-0.5 font-mono text-[11px] font-medium leading-none text-vf-text-secondary tabular-nums ${className}`}
    >
      {children}
    </kbd>
  );
}

/* -------------------------------------------------------------------------- */
/* InlineAlert                                                                */
/* -------------------------------------------------------------------------- */

export type AlertTone = 'success' | 'warning' | 'error' | 'info';

const ALERT_STYLES: Record<AlertTone, { box: string; icon: typeof Info; role: 'status' | 'alert' }> = {
  success: {
    box: 'border-vf-success-border bg-vf-success-soft text-vf-success',
    icon: CheckCircle2,
    role: 'status',
  },
  info: {
    box: 'border-vf-info-border bg-vf-info-soft text-vf-info',
    icon: Info,
    role: 'status',
  },
  warning: {
    box: 'border-vf-warning-border bg-vf-warning-soft text-vf-warning',
    icon: AlertTriangle,
    role: 'alert',
  },
  error: {
    box: 'border-vf-error-border bg-vf-error-soft text-vf-error',
    icon: AlertCircle,
    role: 'alert',
  },
};

export function InlineAlert({
  tone = 'info',
  children,
  className = '',
}: {
  tone?: AlertTone;
  children: ReactNode;
  className?: string;
}) {
  const config = ALERT_STYLES[tone];
  const Icon = config.icon;
  return (
    <div
      role={config.role}
      className={`flex items-start gap-2.5 rounded-[8px] border px-3.5 py-2.5 text-[12.5px] leading-[1.45] ${config.box} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* EmptyState                                                                 */
/* -------------------------------------------------------------------------- */

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div
        className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-[10px] border border-vf-border bg-vf-surface-elevated text-vf-text-muted"
        aria-hidden="true"
      >
        {icon}
      </div>
      <h2 className="font-display text-[14px] font-semibold text-vf-text-primary">{title}</h2>
      <p className="mt-1.5 max-w-md text-[12.5px] leading-[1.55] text-vf-text-secondary">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* ToggleSwitch                                                               */
/* -------------------------------------------------------------------------- */

export function ToggleSwitch({
  checked,
  disabled = false,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="text-[13px] font-medium leading-[1.4] text-vf-text-primary">{label}</div>
        {description && (
          <div className="mt-0.5 text-[12px] leading-[1.45] text-vf-text-secondary">
            {description}
          </div>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
          checked
            ? 'border-transparent bg-vf-accent-fill'
            : 'border-vf-border-strong bg-vf-surface-elevated'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform duration-150 ${
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          }`}
        />
      </button>
    </div>
  );
}
