import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { PlanTier } from '../../shared/types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function formatDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function tierLabel(tier: PlanTier): string {
  switch (tier) {
    case 'FREE':
      return 'Free';
    case 'BASIC':
      return 'Basic';
    case 'PREMIUM':
      return 'Premium';
  }
}

export function avatarPalette(key: string): { bg: string; fg: string } {
  switch (key) {
    case 'gold':
      return { bg: '#3B2F18', fg: '#E6BF6F' };
    case 'slate':
      return { bg: '#202632', fg: '#9DB4D4' };
    case 'emerald':
      return { bg: '#162C24', fg: '#6FCF97' };
    case 'indigo':
      return { bg: '#221F35', fg: '#A8A1E8' };
    case 'crimson':
    default:
      return { bg: '#3A191B', fg: '#F07174' };
  }
}

export function getOrCreateBrowserDeviceId(): string {
  const key = 'streamone_device_id';
  try {
    const existing = window.sessionStorage.getItem(key);
    if (existing) return existing;
    const id = `dev_web_${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(key, id);
    return id;
  } catch {
    return 'dev_web_browser';
  }
}
