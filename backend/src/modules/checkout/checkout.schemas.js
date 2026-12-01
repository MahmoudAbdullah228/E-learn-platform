import { z } from 'zod';
import { couponCodeSchema } from '../instructorCoupons/coupon.schemas.js';

export const checkoutParamsSchema = z.object({
  courseId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid course id'),
}).strict();
export const checkoutBodySchema = z.object({ couponCode: couponCodeSchema.optional(),
  paymentMarket: z.enum(['egypt', 'international']).optional(),
  phoneNumber: z.string().trim().regex(/^(?:\+20|0)1[0125]\d{8}$/).optional(),
  expectedAmountMinor: z.number().int().safe().positive().optional(),
}).strict().refine(input => (input.couponCode === undefined) === (input.expectedAmountMinor === undefined),
  { message: 'A coupon code and its quoted amount must be sent together' })
  .refine(input => input.phoneNumber === undefined || input.paymentMarket === 'egypt',
    { message: 'The phone number is only used for local checkout', path: ['phoneNumber'] }).optional();
