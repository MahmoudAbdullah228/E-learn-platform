import { Snowflake } from 'lucide-react';
import { useTranslation } from '@/i18n';
import { formatStreakRewardDate } from './streakRewardDates';
import type { LearningStreakDto } from './learningStreakApi';

export function StreakFreezeSummary({ rewards }: { rewards: LearningStreakDto['rewards'] }) {
  const { t } = useTranslation();
  const { freezesAvailable, lastFrozenDate } = rewards;

  return (
    <div className="mt-4 flex items-start gap-3 rounded-xl border border-sky-100 bg-sky-50 p-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-sky-700">
        <Snowflake aria-hidden="true" className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm font-bold text-sky-950">
          <span>{t('student.streakFreeze')}</span>
          <span className="tabular-nums">{t('student.freezesAvailable', { count: freezesAvailable })}</span>
        </div>
        <p className="mt-1 text-xs leading-5 text-sky-900">
          {lastFrozenDate ? (
            <>{t('student.streakFreezeLastUsed')} <time dateTime={lastFrozenDate}>{formatStreakRewardDate(lastFrozenDate)}</time>. </>
          ) : null}
          {t('student.streakFreezeDesc')}
        </p>
      </div>
    </div>
  );
}
