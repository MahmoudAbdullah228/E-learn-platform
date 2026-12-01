import assert from 'node:assert/strict';
import test from 'node:test';

import { presentLearningStreak, recordStudyCompletion } from '../src/modules/learningStreak/learningStreak.policy.js';

test('Cairo days roll over at midnight during summer and winter', () => {
  for (const [before, after, date] of [
    ['2026-07-01T20:59:59Z', '2026-07-01T21:00:00Z', '2026-07-02'],
    ['2026-12-31T21:59:59Z', '2026-12-31T22:00:00Z', '2027-01-01'],
  ]) {
    const streak = recordStudyCompletion(undefined, new Date(before));
    const next = presentLearningStreak(streak, new Date(after));
    assert.equal(next.studyDate, date);
    assert.equal(next.streakAtRisk, true);
    assert.equal(next.completedToday, false);
    assert.equal(next.todayCompletedLessons, 0);
    assert.equal(recordStudyCompletion(streak, new Date(after)).currentStreakDays, 2);
  }
});

test('same-day study adds only lessons, and a gap preserves the personal best', () => {
  const at = new Date('2026-07-01T13:00:00Z');
  assert.deepEqual(presentLearningStreak(undefined, at), { studyDate: '2026-07-01', currentStreakDays: 0,
    timezone: 'Africa/Cairo',
    longestStreakDays: 0, completedToday: false, streakAtRisk: false, dailyGoalMinutes: 30, todayCompletedLessons: 0,
    rewards: { freezesAvailable: 0, lastFrozenDate: null, earnedMilestones: [] } });
  const first = recordStudyCompletion({ longestStreakDays: 6, dailyGoalMinutes: 15 }, at);
  const repeat = recordStudyCompletion(first, at);
  assert.equal(repeat.currentStreakDays, 1);
  assert.equal(repeat.todayCompletedLessons, 2);
  const later = new Date('2026-07-03T13:00:00Z');
  assert.equal(presentLearningStreak(repeat, later).currentStreakDays, 0);
  assert.equal(presentLearningStreak(repeat, later).streakAtRisk, false);
  assert.deepEqual(recordStudyCompletion(repeat, later), { lastStudyDate: '2026-07-03', currentStreakDays: 1,
    timezone: 'Africa/Cairo', lastStudyAt: later,
    longestStreakDays: 6, dailyGoalMinutes: 15, todayCompletedLessons: 1, freezesAvailable: 0,
    lastFrozenDate: null, milestoneAwards: [{ days: 3, earnedOn: null }] });
});

test('the browser timezone drives new streaks and a travel change cannot count an open day twice', () => {
  const initial = new Date('2026-11-30T08:01:00Z');
  const first = recordStudyCompletion(undefined, initial, 'America/Los_Angeles');
  assert.equal(first.timezone, 'America/Los_Angeles');
  assert.equal(first.lastStudyDate, '2026-11-30');
  const midway = recordStudyCompletion(first, new Date('2026-11-30T18:00:00Z'), 'Asia/Tokyo');
  assert.equal(midway.currentStreakDays, 1);
  assert.equal(midway.timezone, 'America/Los_Angeles');
  assert.equal(midway.lastStudyAt, initial);
  const next = recordStudyCompletion(midway, new Date('2026-12-01T08:05:00Z'), 'Asia/Tokyo');
  assert.equal(next.timezone, 'Asia/Tokyo');
  assert.equal(next.currentStreakDays, 2);
  assert.equal(next.lastStudyDate, '2026-12-01');
});

test('a legacy Cairo date preserves streak continuity when the requested calendar differs', () => {
  const legacy = { lastStudyDate: '2026-11-30', currentStreakDays: 6, longestStreakDays: 6 };
  const next = recordStudyCompletion(legacy, new Date('2026-11-30T22:30:00Z'), 'America/Los_Angeles');
  assert.equal(next.lastStudyDate, '2026-11-30');
  assert.equal(next.currentStreakDays, 7);
  assert.equal(next.freezesAvailable, 1);
});

const noon = date => new Date(`${date}T12:00:00Z`);

test('consecutive study grants permanent milestone badges and caps freezes at two', () => {
  let streak;
  for (let day = 1; day <= 30; day += 1) {
    streak = recordStudyCompletion(streak, noon(`2026-11-${String(day).padStart(2, '0')}`));
    assert.equal(streak.freezesAvailable, Math.min(2, Math.floor(day / 7)));
  }
  const rewards = presentLearningStreak(streak, noon('2026-12-04')).rewards;
  assert.deepEqual(rewards.earnedMilestones, [3, 7, 14, 30].map(days => ({
    days, earnedOn: `2026-11-${String(days).padStart(2, '0')}`,
  })));
  assert.equal(rewards.freezesAvailable, 0);
});

test('missed Cairo days consume one freeze each and add no study credit', () => {
  const streak = { lastStudyDate: '2026-11-28', currentStreakDays: 13, longestStreakDays: 13, freezesAvailable: 2 };
  const at = noon('2026-12-01');
  const displayed = presentLearningStreak(streak, at);
  assert.equal(displayed.currentStreakDays, 13);
  assert.equal(displayed.streakAtRisk, true);
  assert.equal(displayed.rewards.freezesAvailable, 0);
  assert.equal(displayed.rewards.lastFrozenDate, '2026-11-30');
  assert.deepEqual(presentLearningStreak(streak, at), displayed);
  const resumed = recordStudyCompletion(streak, at);
  assert.equal(resumed.currentStreakDays, 14);
  assert.equal(resumed.freezesAvailable, 1);
  assert.equal(recordStudyCompletion(resumed, at).freezesAvailable, 1);
  assert.deepEqual(resumed.milestoneAwards.at(-1), { days: 14, earnedOn: '2026-12-01' });
  const expired = presentLearningStreak(streak, noon('2026-12-02'));
  assert.equal(expired.currentStreakDays, 0);
  assert.equal(expired.rewards.freezesAvailable, 0);
  assert.equal(expired.rewards.lastFrozenDate, '2026-11-30');
});
