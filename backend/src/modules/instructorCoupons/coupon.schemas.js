import { z } from 'zod';
import { courseIdParamsSchema } from '../courses/courses.schemas.js';

export const couponCodeSchema = z.string().trim().max(24).toUpperCase().regex(/^[A-Z0-9][A-Z0-9-]{2,23}$/);
export const couponQuoteSchema = z.object({ code: couponCodeSchema }).strict();
export const couponCreateSchema = couponQuoteSchema.extend({
  expiresAt: z.iso.datetime({ offset: true }).transform(value => new Date(value)),
  maxUses: z.number().int().min(1).max(10000),
}).strict();
export const couponParams = courseIdParamsSchema.extend({ couponId: z.string().regex(/^[a-f\d]{24}$/i) });
