import type { ReactNode } from 'react';
import { MonolithSkyline } from './QuixadaMotif';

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
    <div className="relative overflow-hidden flex flex-col items-center text-center px-6 py-10 gap-2 rounded-xl border border-line/70 bg-surface-raised/60">
      <MonolithSkyline className="absolute inset-x-0 bottom-0 h-20 w-full text-accent opacity-25" />
      <div
        className="relative w-[84px] h-[84px] rounded-xl flex items-center justify-center text-accent shadow-md mb-3 border border-line/60"
        style={{ backgroundImage: 'var(--gradient-hero), linear-gradient(135deg, var(--color-accent-tint), var(--color-accent-2-tint))' }}
      >
        {icon}
      </div>
      <div className="relative font-heading font-bold text-17 text-ink">{title}</div>
      <p className="relative text-13-5 leading-[1.55] text-ink-2 max-w-[340px]">{description}</p>
      {action && <div className="relative mt-4">{action}</div>}
    </div>
  );
}
