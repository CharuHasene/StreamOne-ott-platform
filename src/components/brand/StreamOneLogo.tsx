import { cn } from '../../lib/utils';

export function StreamOneLogo({
  className,
  size = 'md',
}: {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const iconDim = size === 'lg' ? 28 : size === 'sm' ? 20 : 24;
  const textClass =
    size === 'lg'
      ? 'text-2xl tracking-[-0.03em]'
      : size === 'sm'
      ? 'text-base tracking-[-0.025em]'
      : 'text-lg tracking-[-0.025em]';

  return (
    <span className={cn('inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none', className)}>
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="28" height="28" rx="6" fill="#E13C40" />
        <path d="M12.5 9.5L23 16L12.5 22.5V9.5Z" fill="#0B0B0D" />
        <path d="M9.5 9.5V22.5" stroke="#F5F5F7" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span className={cn('font-display font-bold text-[#F5F5F7]', textClass)}>
        Stream<span className="text-[#E13C40]">One</span>
      </span>
    </span>
  );
}
