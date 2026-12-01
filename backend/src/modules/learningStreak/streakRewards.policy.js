export const STREAK_MILESTONES = [3, 7, 14, 30];
const freezeIntervalDays = 7;
const maxFreezes = 2;
const dayInMilliseconds = 86_400_000;

export function resolveStreakGap(streak, studyDate) {
  const balance = streak?.freezesAvailable ?? 0;
  const previousDate = streak?.lastStudyDate;
  const previousDay = Date.parse(previousDate);
  const elapsedDays = previousDate ? (Date.parse(studyDate) - previousDay) / dayInMilliseconds : 0;
  const missedDays = Math.max(0, elapsedDays - 1);
  const used = Math.min(balance, missedDays);
  return {
    currentStreakDays: missedDays <= balance ? streak?.currentStreakDays ?? 0 : 0,
    freezesAvailable: balance - used,
    lastFrozenDate: used > 0
      ? new Date(previousDay + used * dayInMilliseconds).toISOString().slice(0, 10)
      : streak?.lastFrozenDate ?? null,
  };
}

export function presentStreakRewards(streak, { freezesAvailable, lastFrozenDate }) {
  const recordedDates = new Map(streak?.milestoneAwards?.map(award => [award.days, award.earnedOn]));
  return {
    freezesAvailable,
    lastFrozenDate,
    earnedMilestones: STREAK_MILESTONES.filter(days => days <= (streak?.longestStreakDays ?? 0))
      .map(days => ({ days, earnedOn: recordedDates.get(days) ?? null })),
  };
}

export function awardStudyRewards({ studyDate, rewards, completedToday, longestStreakDays }, currentStreakDays) {
  const earnedFreeze = !completedToday && currentStreakDays % freezeIntervalDays === 0;
  const newMilestone = currentStreakDays > longestStreakDays && STREAK_MILESTONES.includes(currentStreakDays);
  return {
    freezesAvailable: Math.min(maxFreezes, rewards.freezesAvailable + Number(earnedFreeze)),
    lastFrozenDate: rewards.lastFrozenDate,
    milestoneAwards: newMilestone
      ? [...rewards.earnedMilestones, { days: currentStreakDays, earnedOn: studyDate }]
      : rewards.earnedMilestones,
  };
}
