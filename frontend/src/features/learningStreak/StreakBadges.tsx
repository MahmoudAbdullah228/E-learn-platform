import { CheckCircle2 } from 'lucide-react';
import { DashboardErrorState, DashboardSkeleton } from '@/components/dashboard';
import { useTranslation } from '@/i18n';
import { cn } from '@/lib/cn';
import { useLearningStreak } from './learningStreakApi';
import type { StreakMilestone } from './learningStreakApi';
import { StreakBadgeIcon } from './StreakBadgeIcon';
import { formatStreakRewardDate } from './streakRewardDates';

const milestones = [
  {
    days: 3,
    nameKey: 'student.milestone3Name',
    subtitleKey: 'student.milestone3Subtitle',
    cardClass: 'border-emerald-200 bg-gradient-to-br from-emerald-50/80 via-white to-white',
    pillClass: 'bg-emerald-100 text-emerald-800',
  },
  {
    days: 7,
    nameKey: 'student.milestone7Name',
    subtitleKey: 'student.milestone7Subtitle',
    cardClass: 'border-orange-200 bg-gradient-to-br from-orange-50/80 via-white to-white',
    pillClass: 'bg-orange-100 text-orange-800',
  },
  {
    days: 14,
    nameKey: 'student.milestone14Name',
    subtitleKey: 'student.milestone14Subtitle',
    cardClass: 'border-violet-200 bg-gradient-to-br from-violet-50/80 via-white to-white',
    pillClass: 'bg-violet-100 text-violet-800',
  },
  {
    days: 30,
    nameKey: 'student.milestone30Name',
    subtitleKey: 'student.milestone30Subtitle',
    cardClass: 'border-amber-200 bg-gradient-to-br from-amber-50/85 via-white to-white',
    pillClass: 'bg-amber-100 text-amber-900',
  },
] as const satisfies ReadonlyArray<{
  days: StreakMilestone;
  nameKey: string;
  subtitleKey: string;
  cardClass: string;
  pillClass: string;
}>;

export function StreakBadges() {
  const { t } = useTranslation();
  const { data, isError, refetch } = useLearningStreak();
  const rewards = data?.data.streak?.rewards;
  const earnedCount = rewards
    ? milestones.filter(({ days }) => rewards.earnedMilestones.some((b) => b.days === days)).length
    : 0;

  return (
    <section
      aria-labelledby="streak-badges-heading"
      className="rounded-xxl border border-hairline bg-white p-5 shadow-card sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="streak-badges-heading" className="text-lg font-bold text-ink">
            {t('student.streakBadgesHeading')}
          </h2>
          <p className="mt-0.5 text-xs text-ink-secondary">
            {t('student.streakBadgesSubtitle')}
          </p>
        </div>
        {rewards && (
          <span className="inline-flex items-center rounded-full bg-primary-tint px-3 py-1 text-xs font-bold text-primary">
            {t('student.earnedCount', { earned: earnedCount, total: milestones.length })}
          </span>
        )}
      </div>

      {rewards ? (
        <ul className="mt-4 grid gap-3.5 sm:grid-cols-2">
          {milestones.map(({ days, nameKey, subtitleKey, cardClass, pillClass }) => {
            const award = rewards.earnedMilestones.find((badge) => badge.days === days);
            const earned = Boolean(award);

            return (
              <li
                key={days}
                className={cn(
                  'group flex items-center gap-3.5 rounded-2xl border p-3.5 transition-all',
                  earned
                    ? cn(cardClass, 'shadow-card hover:shadow-tile-hover')
                    : 'border-dashed border-border bg-surface-subtle/70',
                )}
              >
                <StreakBadgeIcon days={days} earned={earned} />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className={cn('truncate text-sm font-bold', earned ? 'text-ink' : 'text-ink-nav')}>
                      {t(nameKey)}
                    </p>
                    {earned && (
                      <span
                        className={cn(
                          'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                          pillClass,
                        )}
                      >
                        <CheckCircle2 aria-hidden="true" className="size-3" />
                        {t('student.badgeUnlocked')}
                      </span>
                    )}
                  </div>

                  <p className="mt-0.5 text-xs text-ink-secondary">{t(subtitleKey)}</p>

                  <p className="mt-1.5 text-[11px] font-medium text-ink-nav">
                    {earned
                      ? t('student.badgeMetaEarned', { days })
                      : t('student.badgeMetaLocked', { days })}
                    {award?.earnedOn && (
                      <>
                        {' '}
                        <time dateTime={award.earnedOn}>{formatStreakRewardDate(award.earnedOn)}</time>
                      </>
                    )}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      ) : isError ? (
        <DashboardErrorState
          message={t('student.streakBadgesError')}
          onRetry={() => void refetch()}
        />
      ) : (
        <DashboardSkeleton rows={2} />
      )}
    </section>
  );
}
