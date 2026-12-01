import { Check, Flame, Target, Trophy } from 'lucide-react';
import { useId } from 'react';
import { cn } from '@/lib/cn';
import { dailyStudyGoals, useUpdateDailyStudyGoalMutation } from './learningStreakApi';
import type { LearningStreakDto } from './learningStreakApi';
import { StreakFreezeSummary } from './StreakFreezeSummary';

export function LearningStreakCard({ streak }: { streak: LearningStreakDto }) {
  const headingId = useId();
  const [updateGoal, { isLoading, isError, originalArgs }] = useUpdateDailyStudyGoalMutation();
  const goal = isLoading ? originalArgs : streak.dailyGoalMinutes;
  const days = streak.currentStreakDays;
  const today = streak.todayCompletedLessons;
  const todayMessage = streak.completedToday
    ? `${today} ${today === 1 ? 'lesson' : 'lessons'} completed today`
    : streak.streakAtRisk
      ? 'Finish a new lesson today to keep your streak.'
      : 'Finish a new lesson to start your streak.';

  return (
    <section aria-labelledby={headingId} className="grid overflow-hidden rounded-xxl border border-teal-100 bg-white shadow-card lg:grid-cols-[1.2fr_1fr]">
      <div className="bg-linear-to-br from-teal-50 via-white to-white px-5 py-6 sm:px-7">
        <div className="flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl border border-orange-200 bg-orange-100 text-orange-700 shadow-[0_3px_0_#fed7aa]">
            <Flame aria-hidden="true" className="size-7 fill-orange-300" />
          </span>
          <div>
            <h2 id={headingId} className="text-sm font-bold text-teal-800">Learning streak</h2>
            <p className="text-3xl font-extrabold tracking-tight text-ink tabular-nums">
              {days} {days === 1 ? 'day' : 'days'}
            </p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink-nav">
            <Trophy aria-hidden="true" className="size-4 text-amber-700" /> Personal best {streak.longestStreakDays}
          </span>
          <span role="status" className={cn('inline-flex items-center gap-1.5 rounded-lg font-medium',
            streak.completedToday && 'bg-emerald-100 px-2.5 py-1 text-emerald-800',
            streak.streakAtRisk && 'bg-amber-100 px-2.5 py-1 text-amber-900',
            !streak.completedToday && !streak.streakAtRisk && 'text-ink-nav')}>
            {streak.completedToday && <Check aria-hidden="true" className="size-4" />}
            {todayMessage}
          </span>
        </div>
        {streak.rewards && <StreakFreezeSummary rewards={streak.rewards} />}
      </div>

      <div className="border-t border-teal-100 px-5 py-6 sm:px-7 lg:border-t-0 lg:border-l">
        <fieldset className="min-w-0">
          <legend className="mb-1 flex items-center gap-2 text-base font-bold text-ink">
            <Target aria-hidden="true" className="size-5 text-teal-700" /> Daily study goal
          </legend>
          <p className="mb-3 text-sm text-ink-nav">Choose a daily pace to estimate your course finish dates.</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {dailyStudyGoals.map((minutes) => (
              <button key={minutes} type="button" aria-pressed={goal === minutes} aria-disabled={isLoading}
                onClick={() => {
                  if (!isLoading && minutes !== streak.dailyGoalMinutes) void updateGoal(minutes);
                }}
                className={cn('min-h-11 rounded-xl border px-2 text-sm font-bold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 motion-reduce:transition-none aria-disabled:cursor-wait',
                  goal === minutes
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-hairline bg-white text-ink hover:border-teal-600 hover:bg-teal-50')}>
                {minutes} min
              </button>
            ))}
          </div>
          {isLoading && <p role="status" className="mt-2 text-sm text-ink-nav">Saving goal…</p>}
          {isError && <p role="alert" className="mt-2 text-sm text-red-700">Couldn’t save your goal. Try again.</p>}
        </fieldset>
      </div>
    </section>
  );
}
