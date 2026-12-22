import { BRANDING } from '@/config/constants';
import { cn } from '@/utils/format';

interface DeveloperCreditProps {
  className?: string;
  darkSurface?: boolean;
}

export function DeveloperCredit({ className, darkSurface = false }: DeveloperCreditProps) {
  return (
    <p className={cn('text-[11px] leading-none', darkSurface ? 'text-sidebar-muted' : 'text-muted-foreground', className)}>
      Powered by{' '}
      <a
        href={BRANDING.companyUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          'font-semibold underline-offset-2 hover:underline transition-colors',
          darkSurface ? 'text-indigo-300 hover:text-white' : 'text-primary hover:text-primary-hover',
        )}
      >
        {BRANDING.companyName}
      </a>
    </p>
  );
}
