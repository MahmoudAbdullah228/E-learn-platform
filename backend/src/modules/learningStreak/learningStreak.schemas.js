import { z } from 'zod';

import { DAILY_STUDY_GOALS } from './learningStreak.policy.js';
import { normalizeStudyTimezone } from './studyCalendar.js';

export const studyTimezoneSchema = z.string().max(100).refine(value => Boolean(normalizeStudyTimezone(value)), 'Invalid IANA timezone');
export const streakQuerySchema = z.object({ timezone: studyTimezoneSchema.optional() }).strict();
export const updateGoalSchema = z.object({ dailyGoalMinutes: z.literal(DAILY_STUDY_GOALS) }).strict();
