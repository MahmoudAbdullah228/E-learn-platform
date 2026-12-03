import { CalendarCheck } from 'lucide-react';
import { useTranslation } from '@/i18n';
import { estimateFinishDate } from './finishDate';
import type { LearningStreakDto } from './learningStreakApi';

export function EstimatedFinish({ streak, remainingSeconds }: {
  streak?: LearningStreakDto;
  remainingSeconds: number | null;
}) {
  const { t } = useTranslation();
  if (!streak || remainingSeconds === null) return null;
  const finish = estimateFinishDate(streak.studyDate, remainingSeconds, streak.dailyGoalMinutes);
  if (!finish) return null;

  return (
    <p className="flex items-start gap-1.5 text-sm text-ink-nav">
      <CalendarCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-teal-700" />
      <span>
        {t('student.estimatedFinish')} <time dateTime={finish.date} className="font-semibold text-ink">{finish.label}</time>
        <span className="block text-xs sm:inline"> <span className="hidden sm:inline">· </span>{t('student.minutesPerDay', { minutes: streak.dailyGoalMinutes })}</span>
      </span>
    </p>
  );
}
