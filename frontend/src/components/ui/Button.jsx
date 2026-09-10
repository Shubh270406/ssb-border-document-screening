import React from 'react';

export default function Button({
  children,
  variant = 'primary', // 'primary' | 'secondary' | 'outline-danger' | 'danger' | 'ghost'
  size = 'default', // 'default' (36px) | 'compact' (32px) | 'large' (40px)
  type = 'button',
  disabled = false,
  onClick,
  icon: Icon,
  className = '',
  title,
  style = {},
  ...props
}) {
  const baseClasses =
    'inline-flex items-center justify-center font-medium transition-colors cursor-pointer select-none disabled:opacity-50 disabled:cursor-not-allowed rounded-sm border';

  const sizeClasses = {
    compact: 'h-8 px-2.5 text-xs gap-1.5',
    default: 'h-9 px-3.5 text-xs gap-2',
    large: 'h-10 px-4 text-sm gap-2',
  }[size] || 'h-9 px-3.5 text-xs gap-2';

  const variantClasses = {
    primary:
      'bg-accent hover:bg-accent-hover text-white border-transparent focus-visible:ring-2 focus-visible:ring-accent',
    secondary:
      'bg-surface hover:bg-surface-alt text-ink border-border-strong hover:border-ink-secondary focus-visible:ring-2 focus-visible:ring-accent',
    'outline-danger':
      'bg-transparent hover:bg-danger-subtle text-danger border-danger hover:border-danger focus-visible:ring-2 focus-visible:ring-danger',
    danger:
      'bg-danger hover:bg-[#991B1B] text-white border-transparent focus-visible:ring-2 focus-visible:ring-danger',
    ghost:
      'bg-transparent hover:bg-surface-alt text-ink-secondary hover:text-ink border-transparent',
  }[variant] || 'bg-accent text-white border-transparent';

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      title={title}
      className={`${baseClasses} ${sizeClasses} ${variantClasses} ${className}`}
      style={style}
      {...props}
    >
      {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
      <span>{children}</span>
    </button>
  );
}
