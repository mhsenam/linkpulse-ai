import type { SectionType } from '@shared/types';

export const SECTION_LABELS: Record<SectionType, { en: string; fa: string }> = {
  top_fold: { en: 'Top Fold (Hero)', fa: 'نمای بالا (عکس و بنر)' },
  about_featured: { en: 'About & Featured', fa: 'درباره من و برگزیده‌ها' },
  experience: { en: 'Experience', fa: 'سوابق شغلی' },
  education: { en: 'Education', fa: 'تحصیلات' },
  certifications: { en: 'Certifications', fa: 'مدارک و گواهینامه‌ها' },
  skills: { en: 'Skills', fa: 'مهارت‌ها' },
  recommendations: { en: 'Recommendations', fa: 'توصیه‌نامه‌ها' },
  recent_activity: { en: 'Recent Posts', fa: 'پست‌ها و فعالیت‌های اخیر' },
  analytics: { en: 'Profile Analytics', fa: 'آمار پروفایل' },
  manual_snap: { en: 'Manual Snap', fa: 'اسنپ دستی' },
};

export function scoreColor(score: number): string {
  if (score >= 80) return '#10B981';
  if (score >= 60) return '#38BDF8';
  if (score >= 40) return '#F59E0B';
  return '#F43F5E';
}

export function scoreBadgeClass(score: number): string {
  if (score >= 80) return 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30';
  if (score >= 60) return 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/30';
  if (score >= 40) return 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30';
  return 'bg-[#F43F5E]/15 text-[#F43F5E] border-[#F43F5E]/30';
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function formatDualTimeNow(): string {
  const now = new Date();
  const ny = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(now);
  const tehran = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tehran',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  return `${ny} ET (${tehran} Tehran)`;
}
