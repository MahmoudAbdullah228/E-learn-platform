import { Router } from 'express';

import { env } from '../../config/env.js';
import { authenticate, authorize } from '../../middlewares/authenticate.js';
import { createAuthenticatedRateLimiter } from '../../middlewares/rateLimiter.js';
import { validateBody, validateQuery } from '../../middlewares/validate.js';
import { createLearningStreakController } from './learningStreak.controller.js';
import { streakQuerySchema, updateGoalSchema } from './learningStreak.schemas.js';

export function createLearningStreakRouter({ service, rateLimitStoreFactory }) {
  const router = Router();
  const controller = createLearningStreakController({ service });
  const limit = createAuthenticatedRateLimiter({ namespace: 'learning-streak',
    windowMs: env.LEARNING_PROGRESS_RATE_LIMIT_WINDOW_MS, limit: env.LEARNING_PROGRESS_RATE_LIMIT_MAX,
    storeFactory: rateLimitStoreFactory });
  router.use(authenticate, authorize('student'), limit, validateQuery(streakQuerySchema));
  router.get('/', controller.getStreak);
  router.patch('/', validateBody(updateGoalSchema), controller.updateGoal);
  return router;
}
