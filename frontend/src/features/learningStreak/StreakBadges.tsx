import { Crown, Flame, LockKeyhole, Sprout, Zap } from 'lucide-react';
import { DashboardErrorState, DashboardSkeleton } from '@/components/dashboard';
import { cn } from '@/lib/cn';
import { useLearningStreak } from './learningStreakApi';
import { formatStreakRewardDate } from './streakRewardDates';
import type { StreakMilestone } from './learningStreakApi';

const milestones = [
  { days: 3, name: 'Getting Started', Icon: Sprout, color: 'bg-emerald-100 text-emerald-800' },
  { days: 7, name: '7-Day Warrior', Icon: Flame, color: 'bg-orange-100 text-orange-800' },
  { days: 14, name: 'Unstoppable', Icon: Zap, color: 'bg-violet-100 text-violet-800' },
  { days: 30, name: 'Committed Learner', Icon: Crown, color: 'bg-amber-100 text-amber-900' },
] as const satisfies ReadonlyArray<{ days: StreakMilestone; name: string; Icon: typeof Crown; color: string }>;

export function StreakBadges() {
  const { data, isError, refetch } = useLearningStreak();
  const rewards = data?.data.streak?.rewards;

  return (
    <section aria-labelledby="streak-badges-heading" className="rounded-xxl border border-hairline bg-white p-5 shadow-card sm:p-6">
      <h2 id="streak-badges-heading" className="text-lg font-bold text-ink">Streak badges</h2>
      {rewards ? (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {milestones.map(({ days, name, Icon, color }) => {
            const award = rewards.earnedMilestones.find(badge => badge.days === days);
            return (
              <li key={days} className="flex items-center gap-3 rounded-xl border border-border p-3">
                <span className={cn('grid size-10 shrink-0 place-items-center rounded-lg', award ? color : 'bg-surface-muted text-ink-nav')}>
                  {award ? <Icon aria-hidden="true" className="size-5" /> : <LockKeyhole aria-hidden="true" className="size-5" />}
                </span>
                <div>
                  <p className="text-sm font-bold text-ink">{name}</p>
                  <p className="mt-0.5 text-xs text-ink-nav">
                    {days}-day streak · {award ? 'Earned' : 'Locked'}
                    {award?.earnedOn && <> <time dateTime={award.earnedOn}>{formatStreakRewardDate(award.earnedOn)}</time></>}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      ) : isError ? (
        <DashboardErrorState message="Your streak badges couldn’t be loaded." onRetry={() => void refetch()} />
      ) : <DashboardSkeleton rows={2} />}
    </section>
  );
}
