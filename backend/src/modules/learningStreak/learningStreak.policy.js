import { awardStudyRewards, presentStreakRewards, resolveStreakGap } from './streakRewards.policy.js';
import { resolveStudyCalendar } from './studyCalendar.js';

export const DAILY_STUDY_GOALS = [15, 30, 45, 60];

export function presentLearningStreak(streak, now, timezone) {
  const calendar = resolveStudyCalendar(streak, now, timezone);
  const { studyDate, lastStudyDate } = calendar;
  const completedToday = lastStudyDate === studyDate;
  const gap = resolveStreakGap({ lastStudyDate, currentStreakDays: streak?.currentStreakDays,
    freezesAvailable: streak?.freezesAvailable, lastFrozenDate: streak?.lastFrozenDate }, studyDate);
  return {
    studyDate,
    timezone: calendar.timezone,
    currentStreakDays: gap.currentStreakDays,
    longestStreakDays: streak?.longestStreakDays ?? 0,
    completedToday,
    streakAtRisk: !completedToday && gap.currentStreakDays > 0,
    dailyGoalMinutes: streak?.dailyGoalMinutes ?? 30,
    todayCompletedLessons: completedToday ? streak.todayCompletedLessons : 0,
    rewards: presentStreakRewards(streak, gap),
  };
}

export function recordStudyCompletion(streak, now, timezone) {
  const today = presentLearningStreak(streak, now, timezone);
  const currentStreakDays = today.currentStreakDays + Number(!today.completedToday);
  return {
    lastStudyDate: today.studyDate,
    lastStudyAt: today.completedToday ? streak.lastStudyAt ?? now : now,
    timezone: today.timezone,
    currentStreakDays,
    longestStreakDays: Math.max(today.longestStreakDays, currentStreakDays),
    todayCompletedLessons: today.todayCompletedLessons + 1,
    dailyGoalMinutes: today.dailyGoalMinutes,
    ...awardStudyRewards(today, currentStreakDays),
  };
}
