import { Heart } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppSelector } from '@/app/hooks';
import { usePublicToast } from '@/components/public/publicToastContext';
import { useTranslation } from '@/i18n';
import { parseApiError } from '@/lib/apiError';
import { cn } from '@/lib/cn';
import { useSetCourseSavedMutation } from './wishlistApi';
import { queueWishlistIntent } from './wishlistIntent';

export function CourseSaveButton({ courseId, title, saved, loading, onError, onChange, className, tone = 'catalog' }: {
  courseId: string;
  title: string;
  saved: boolean;
  loading?: boolean;
  onError?: (message: string) => void;
  onChange?: (saved: boolean) => void;
  className?: string;
  tone?: 'catalog' | 'dashboard';
}) {
  const user = useAppSelector(state => state.auth.user);
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const { showToast } = usePublicToast();
  const { t } = useTranslation();
  const [setSaved, mutation] = useSetCourseSavedMutation();
  const canSave = !user || user.roles.includes('student');

  const pressed = mutation.isLoading ? mutation.originalArgs?.saved ?? saved : saved;
  const colors = tone === 'dashboard'
    ? pressed ? 'border-primary-soft bg-primary-tint text-primary' : 'border-border bg-surface text-ink-nav hover:text-primary'
    : pressed ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-white bg-white text-ink-nav hover:text-rose-700';

  async function handleClick() {
    if (!user) {
      const returnTo = `${pathname}${search}${hash}`;
      queueWishlistIntent(courseId, returnTo);
      navigate(`/login?redirect=${encodeURIComponent(returnTo)}`);
      return;
    }
    try {
      const result = await setSaved({ accountId: user.id, courseId, saved: !saved }).unwrap();
      onChange?.(result.data.saved);
    } catch (error) {
      const message = parseApiError(error, t('public.unableToUpdateSaved')).message;
      if (onError) onError(message);
      else showToast(message, 'error');
    }
  }

  return (
    <button type="button" aria-label={pressed ? t('public.removeSavedAria', { title }) : t('public.saveCourseAria', { title })}
      aria-pressed={pressed} disabled={!canSave || loading || mutation.isLoading}
      title={canSave ? undefined : t('public.savingStudentsOnly')}
      onClick={() => void handleClick()}
      className={cn('grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border shadow-card transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60',
        colors, className)}>
      <Heart aria-hidden="true" className={cn('size-5', pressed && 'fill-current')} />
    </button>
  );
}
