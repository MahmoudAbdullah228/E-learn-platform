const rewardDateFormatter = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });

export function formatStreakRewardDate(date: string) {
  return rewardDateFormatter.format(new Date(`${date}T00:00:00Z`));
}
