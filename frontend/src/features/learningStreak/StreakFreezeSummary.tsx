import { Snowflake } from 'lucide-react';
import { formatStreakRewardDate } from './streakRewardDates';
import type { LearningStreakDto } from './learningStreakApi';

export function StreakFreezeSummary({ rewards }: { rewards: LearningStreakDto['rewards'] }) {
  const { freezesAvailable, lastFrozenDate } = rewards;

  return (
    <div className="mt-4 flex items-start gap-3 rounded-xl border border-sky-100 bg-sky-50 p-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-sky-700">
        <Snowflake aria-hidden="true" className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm font-bold text-sky-950">
          <span>Streak Freeze</span>
          <span className="tabular-nums">{freezesAvailable} of 2 available</span>
        </div>
        <p className="mt-1 text-xs leading-5 text-sky-900">
          {lastFrozenDate ? (
            <>Last used <time dateTime={lastFrozenDate}>{formatStreakRewardDate(lastFrozenDate)}</time>. </>
          ) : null}
          Earn one every 7 study days in your streak. Each freeze protects one missed day automatically.
        </p>
      </div>
    </div>
  );
}
