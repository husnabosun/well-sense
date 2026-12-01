import type { ReactNode } from 'react';

interface Props { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }

export default function Header({ title, subtitle, actions }: Props) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-white px-4 py-4 sm:px-7">
      <div className="min-w-0">
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold leading-tight">{title}</h1>
        {subtitle && <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
