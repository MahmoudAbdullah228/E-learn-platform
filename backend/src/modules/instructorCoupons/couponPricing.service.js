import { InstructorCoupon } from '../../models/InstructorCoupon.js';
import { Order } from '../../models/Order.js';
import { ApiError } from '../../utils/ApiError.js';
import { couponDiscountMinor } from './coupon.policy.js';

const couponUseFilter = { status: { $in: ['pending', 'paid', 'refunded'] } };

export async function quoteCoupon({ studentId, course, code, now, session, reserve = false }) {
  const filter = { courseId: course._id, code, expiresAt: { $gt: now }, disabledAt: null };
  const coupon = reserve
    ? await InstructorCoupon.findOneAndUpdate(filter, { $inc: { checkoutRevision: 1 } }, { session, timestamps: false })
    : await InstructorCoupon.findOne(filter).session(session);
  if (!coupon) throw new ApiError(409, 'COUPON_UNAVAILABLE', 'This coupon is invalid, expired or disabled');

  const activity = await Order.exists({ studentId, ...couponUseFilter }).session(session);
  if (activity) throw new ApiError(409, 'COUPON_FIRST_PURCHASE_REQUIRED',
    'This coupon is for your first paid purchase. Finish or resolve any open checkout first.');
  const used = await Order.countDocuments({ 'coupon.couponId': coupon._id, ...couponUseFilter }).session(session);
  if (used >= coupon.maxUses) throw new ApiError(409, 'COUPON_LIMIT_REACHED', 'This coupon has reached its usage limit');
  const discountMinor = couponDiscountMinor(course.priceMinor);
  if (discountMinor < 1) throw new ApiError(409, 'COUPON_PRICE_UNSUPPORTED', 'This course price does not support the coupon');
  return { couponId: coupon._id, code: coupon.code, originalAmountMinor: course.priceMinor, discountMinor };
}
