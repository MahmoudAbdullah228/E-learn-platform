import { CalendarCheck } from 'lucide-react';
import { estimateFinishDate } from './finishDate';
import type { LearningStreakDto } from './learningStreakApi';

export function EstimatedFinish({ streak, remainingSeconds }: {
  streak?: LearningStreakDto;
  remainingSeconds: number | null;
}) {
  if (!streak || remainingSeconds === null) return null;
  const finish = estimateFinishDate(streak.studyDate, remainingSeconds, streak.dailyGoalMinutes);
  if (!finish) return null;

  return (
    <p className="flex items-start gap-1.5 text-sm text-ink-nav">
      <CalendarCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-teal-700" />
      <span>
        Estimated finish <time dateTime={finish.date} className="font-semibold text-ink">{finish.label}</time>
        <span className="block text-xs sm:inline"> <span className="hidden sm:inline">· </span>{streak.dailyGoalMinutes} min/day for this course</span>
      </span>
    </p>
  );
}
