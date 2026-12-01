import { Router } from 'express';
import { z } from 'zod';

import { env } from '../../config/env.js';
import { authenticate, authorize } from '../../middlewares/authenticate.js';
import { noStore } from '../../middlewares/noStore.js';
import { createAuthenticatedRateLimiter } from '../../middlewares/rateLimiter.js';
import { validateBody, validateParams, validateQuery } from '../../middlewares/validate.js';
import { courseIdParamsSchema } from '../courses/courses.schemas.js';

const empty = z.object({}).strict();
const courseId = courseIdParamsSchema.shape.courseId.transform(value => value.toLowerCase());
const wishlistParams = z.object({ courseId }).strict();
const listQuery = z.object({
  page: z.string().regex(/^[1-9]\d*$/).default('1').transform(Number).pipe(z.number().int().min(1).max(1_000_000)),
  limit: z.string().regex(/^[1-9]\d*$/).default('12').transform(Number).pipe(z.number().int().min(1).max(100)),
}).strict();
const statusQuery = z.object({ courseIds: z.string().max(2499).transform(value => value.split(','))
  .pipe(z.array(courseId).min(1).max(100)) }).strict();

export function createWishlistRouter({ service, rateLimitStoreFactory }) {
  const router = Router();
  const limit = createAuthenticatedRateLimiter({ namespace: 'wishlist', windowMs: env.PRIVATE_READ_RATE_LIMIT_WINDOW_MS,
    limit: env.PRIVATE_READ_RATE_LIMIT_MAX, storeFactory: rateLimitStoreFactory });
  router.use(noStore, authenticate, authorize('student'), limit);

  const handle = (action, params) => async (request, response) => {
    const data = await service[action]({ studentId: request.auth.userId, ...request[params] });
    response.json({ data });
  };
  router.get('/', validateQuery(listQuery), handle('list', 'validatedQuery'));
  router.get('/status', validateQuery(statusQuery), handle('status', 'validatedQuery'));
  router.put('/:courseId', validateParams(wishlistParams), validateQuery(empty), validateBody(empty.optional()),
    handle('save', 'validatedParams'));
  router.delete('/:courseId', validateParams(wishlistParams), validateQuery(empty), validateBody(empty.optional()),
    handle('remove', 'validatedParams'));
  return router;
}
