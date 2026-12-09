import { cn } from '../../lib/cn';

export function BrandMark({ size = 'md', className }) {
  const sizes = { sm: 'h-7', md: 'h-8', lg: 'h-14' };
  return (
    <svg aria-hidden="true" viewBox="0 0 28 36" className={cn('w-auto shrink-0 text-accent', sizes[size], className)}>
      <path fill="currentColor" d="m1 1 4 3 4-3 5 3 5-3 4 3 4-3v34l-4-3-4 3-5-3-5 3-4-3-4 3z" />
      <path d="M7 12h14M7 17h14M7 22h8" stroke="var(--accent-ink)" strokeWidth="2" />
    </svg>
  );
}

export function Wordmark({ className }) {
  return <span className={cn('wordmark inline-flex items-center gap-2 font-display text-[22px] leading-none', className)}><BrandMark size="sm" />Hisaab Karo</span>;
}
