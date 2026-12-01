import { Router } from 'express';
import { z } from 'zod';

import { env } from '../../config/env.js';
import { authenticate, authorize } from '../../middlewares/authenticate.js';
import { createAuthenticatedRateLimiter } from '../../middlewares/rateLimiter.js';
import { validateParams, validateQuery } from '../../middlewares/validate.js';
import { courseIdParamsSchema } from '../courses/courses.schemas.js';

const analyticsQuery = z.object({}).strict();

export function createInstructorAnalyticsRouter({ service, rateLimitStoreFactory }) {
  const router = Router();
  const limit = createAuthenticatedRateLimiter({ namespace: 'instructor-analytics',
    windowMs: env.PRIVATE_READ_RATE_LIMIT_WINDOW_MS, limit: env.PRIVATE_READ_RATE_LIMIT_MAX,
    storeFactory: rateLimitStoreFactory });
  router.get('/:courseId/analytics', authenticate, authorize('instructor'), limit,
    validateParams(courseIdParamsSchema), validateQuery(analyticsQuery), async (request, response) => {
      const analytics = await service.readCourse({
        instructorId: request.auth.userId, courseId: request.validatedParams.courseId,
      });
      response.json({ data: { analytics } });
    });
  return router;
}
