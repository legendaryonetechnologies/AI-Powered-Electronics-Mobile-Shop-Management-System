import { format, parseISO, isValid } from 'date-fns';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Paise } from '@/types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function toPaise(rupees: number): Paise {
  return Math.round(rupees * 100);
}

export function fromPaise(paise: Paise): number {
  return paise / 100;
}

export function formatINR(paise: Paise, compact = false): string {
  const value = fromPaise(paise || 0);
  if (compact) {
    const abs = Math.abs(value);
    const sign = value < 0 ? '-' : '';
    if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2)}Cr`;
    if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(2)}L`;
    if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(1)}K`;
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-IN').format(n);
}

export function formatDate(iso?: string, pattern = 'dd MMM yyyy'): string {
  if (!iso) return '—';
  const d = parseISO(iso);
  if (!isValid(d)) return '—';
  return format(d, pattern);
}

export function formatDateTime(iso?: string): string {
  return formatDate(iso, 'dd MMM yyyy, hh:mm a');
}

export function csvEscape(value: unknown): string {
  const str = String(value ?? '');
  const sanitized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (sanitized.includes(',') || sanitized.includes('"') || sanitized.includes('\n')) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportToCSV(headers: string[], rows: Array<Array<string | number>>, filename: string): void {
  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map((r) => r.map(csvEscape).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

// Generate deterministic, crisp, category-specific SVG data URL thumbnails
// so zero external image URLs ever break offline or in sandboxes.
const THUMB_PALETTES: Record<string, { bg: string; accent: string; stroke: string; shape: string }> = {
  smartphone: {
    bg: '#EEF2FF',
    accent: '#4F46E5',
    stroke: '#312E81',
    shape: `<rect x="38" y="16" width="44" height="88" rx="8" fill="#1E293B" stroke="ACCENT" stroke-width="2.5"/><rect x="42" y="23" width="36" height="72" rx="4" fill="ACCENT" fill-opacity="0.22"/><rect x="52" y="19" width="16" height="2.5" rx="1.2" fill="#475569"/><circle cx="60" cy="60" r="9" fill="ACCENT" fill-opacity="0.5"/>`,
  },
  laptop: {
    bg: '#ECFEFF',
    accent: '#0891B2',
    stroke: '#164E63',
    shape: `<rect x="22" y="28" width="76" height="50" rx="5" fill="#1E293B" stroke="ACCENT" stroke-width="2.5"/><rect x="27" y="33" width="66" height="40" rx="2" fill="ACCENT" fill-opacity="0.22"/><path d="M12 82 L108 82 L100 90 L20 90 Z" fill="#334155"/>`,
  },
  tv: {
    bg: '#F5F3FF',
    accent: '#7C3AED',
    stroke: '#4C1D95',
    shape: `<rect x="14" y="24" width="92" height="56" rx="4" fill="#0F172A" stroke="ACCENT" stroke-width="2.5"/><rect x="19" y="29" width="82" height="46" rx="2" fill="ACCENT" fill-opacity="0.2"/><rect x="54" y="80" width="12" height="8" fill="#334155"/><rect x="40" y="88" width="40" height="4" rx="2" fill="#475569"/>`,
  },
  accessory: {
    bg: '#F0FDF4',
    accent: '#15803D',
    stroke: '#14532D',
    shape: `<rect x="34" y="28" width="52" height="52" rx="12" fill="ACCENT" fill-opacity="0.18" stroke="ACCENT" stroke-width="2.5"/><circle cx="60" cy="54" r="14" fill="ACCENT" fill-opacity="0.35"/><rect x="52" y="80" width="16" height="12" rx="3" fill="#334155"/>`,
  },
  smart_device: {
    bg: '#ECFEFF',
    accent: '#087E96',
    stroke: '#155E75',
    shape: `<rect x="48" y="16" width="24" height="18" rx="4" fill="#334155"/><rect x="48" y="86" width="24" height="18" rx="4" fill="#334155"/><rect x="34" y="30" width="52" height="60" rx="14" fill="#0F172A" stroke="ACCENT" stroke-width="2.5"/><rect x="40" y="36" width="40" height="48" rx="10" fill="ACCENT" fill-opacity="0.25"/>`,
  },
  gaming: {
    bg: '#FDF2F8',
    accent: '#7C3AED',
    stroke: '#581C87',
    shape: `<path d="M22 66 C22 44 36 38 60 38 C84 38 98 44 98 66 C98 80 86 86 78 78 L70 70 L50 70 L42 78 C34 86 22 80 22 66 Z" fill="#1E293B" stroke="ACCENT" stroke-width="2.5"/><circle cx="42" cy="56" r="5" fill="ACCENT"/><circle cx="78" cy="53" r="3" fill="#67E8F9"/><circle cx="84" cy="59" r="3" fill="#A5B4FC"/>`,
  },
  appliance: {
    bg: '#F0F9FF',
    accent: '#2563EB',
    stroke: '#1E3A8A',
    shape: `<rect x="32" y="16" width="56" height="88" rx="6" fill="#E2E8F0" stroke="ACCENT" stroke-width="2.5"/><line x1="32" y1="50" x2="88" y2="50" stroke="ACCENT" stroke-width="2"/><rect x="74" y="28" width="4" height="14" rx="2" fill="#475569"/><rect x="74" y="58" width="4" height="22" rx="2" fill="#475569"/>`,
  },
  spare_part: {
    bg: '#FFFBEB',
    accent: '#B77917',
    stroke: '#78350F',
    shape: `<rect x="28" y="28" width="64" height="64" rx="8" fill="#1E293B" stroke="ACCENT" stroke-width="2.5"/><rect x="40" y="40" width="40" height="40" rx="4" fill="ACCENT" fill-opacity="0.3"/><line x1="60" y1="16" x2="60" y2="28" stroke="ACCENT" stroke-width="3"/><line x1="60" y1="92" x2="60" y2="104" stroke="ACCENT" stroke-width="3"/><line x1="16" y1="60" x2="28" y2="60" stroke="ACCENT" stroke-width="3"/><line x1="92" y1="60" x2="104" y2="60" stroke="ACCENT" stroke-width="3"/>`,
  },
};

export function generateProductThumbnail(specTemplate: string, accentOverride?: string): string {
  const cfg = THUMB_PALETTES[specTemplate] || THUMB_PALETTES.smartphone;
  const accent = accentOverride || cfg.accent;
  const shape = cfg.shape.replace(/ACCENT/g, accent);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120"><rect width="120" height="120" rx="14" fill="${cfg.bg}"/>${shape}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
