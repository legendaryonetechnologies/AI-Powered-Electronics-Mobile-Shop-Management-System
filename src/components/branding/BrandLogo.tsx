import { useState } from 'react';
import { BRANDING } from '@/config/constants';
import { cn } from '@/utils/format';

interface BrandLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  subtitle?: string;
  darkSurface?: boolean;
}

const SIZE_MAP = {
  sm: 'h-7 w-7',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
  xl: 'h-14 w-14',
};

export function BrandLogo({ className, size = 'md', showText = true, subtitle, darkSurface = false }: BrandLogoProps) {
  const [src, setSrc] = useState(BRANDING.localLogo);

  return (
    <div className={cn('flex items-center gap-2.5 min-w-0', className)}>
      <img
        src={src}
        alt="LEO Smart Retail — Legendary One"
        onError={() => {
          if (src !== BRANDING.fallbackLogo) setSrc(BRANDING.fallbackLogo);
        }}
        className={cn(SIZE_MAP[size], 'shrink-0 object-contain')}
      />
      {showText && (
        <div className="min-w-0 leading-tight">
          <div
            className={cn(
              'font-heading font-bold tracking-tight truncate',
              size === 'sm' ? 'text-sm' : size === 'xl' ? 'text-xl' : 'text-[15px]',
              darkSurface ? 'text-white' : 'text-foreground',
            )}
          >
            LEO Smart Retail
          </div>
          <div
            className={cn(
              'text-[10.5px] font-medium truncate',
              darkSurface ? 'text-sidebar-muted' : 'text-muted-foreground',
            )}
          >
            {subtitle || 'Electronics & Mobile OS'}
          </div>
        </div>
      )}
    </div>
  );
}
