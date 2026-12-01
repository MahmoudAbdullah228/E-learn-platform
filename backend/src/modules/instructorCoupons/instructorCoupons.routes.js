import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { authenticate, authorize } from '../../middlewares/authenticate.js';
import { noStore } from '../../middlewares/noStore.js';
import { createAuthenticatedRateLimiter } from '../../middlewares/rateLimiter.js';
import { validateBody, validateParams } from '../../middlewares/validate.js';
import { courseIdParamsSchema } from '../courses/courses.schemas.js';
import { couponCreateSchema, couponParams } from './coupon.schemas.js';

const scope = request => ({ courseId: request.validatedParams.courseId, instructorId: request.auth.userId });

export function createInstructorCouponsRouter({ service, rateLimitStoreFactory }) {
  const router = Router();
  const policy = [noStore, authenticate, authorize('instructor'), createAuthenticatedRateLimiter({ namespace: 'instructor-coupons',
    windowMs: env.PRIVATE_READ_RATE_LIMIT_WINDOW_MS, limit: env.PRIVATE_READ_RATE_LIMIT_MAX, storeFactory: rateLimitStoreFactory })];
  router.get('/:courseId/coupons', ...policy, validateParams(courseIdParamsSchema), async (request, response) => {
    response.json({ data: { coupons: await service.list(scope(request)) } });
  });
  router.post('/:courseId/coupons', ...policy, validateParams(courseIdParamsSchema), validateBody(couponCreateSchema), async (request, response) => {
    response.status(201).json({ data: { coupon: await service.create(scope(request), request.validatedBody) } });
  });
  router.patch('/:courseId/coupons/:couponId', ...policy, validateParams(couponParams), validateBody(z.object({}).strict()), async (request, response) => {
    response.json({ data: { coupon: await service.disable(scope(request), request.validatedParams.couponId) } });
  });
  return router;
}
