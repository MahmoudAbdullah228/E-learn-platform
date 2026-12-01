import { Course } from '../../models/Course.js';
import { InstructorCoupon } from '../../models/InstructorCoupon.js';
import { ApiError } from '../../utils/ApiError.js';
import { publicCourseFilter } from '../courses/courseAccess.policy.js';

function toCoupon(coupon, now) {
  return { id: String(coupon._id), code: coupon.code, expiresAt: coupon.expiresAt,
    maxUses: coupon.maxUses, disabledAt: coupon.disabledAt,
    status: coupon.disabledAt ? 'disabled' : coupon.expiresAt <= now ? 'expired' : 'active' };
}

async function requireCourse({ courseId, instructorId }, published = false) {
  const ownership = { _id: courseId, instructorId };
  const filter = published ? publicCourseFilter({ ...ownership, priceMinor: { $gte: 20 } }) : ownership;
  if (!await Course.exists(filter)) throw new ApiError(404, 'COURSE_NOT_FOUND', 'Eligible course was not found');
}

export function createInstructorCouponsService({ clock = () => new Date() } = {}) {
  return Object.freeze({
    async list(scope) {
      await requireCourse(scope);
      const coupons = await InstructorCoupon.find({ courseId: scope.courseId }).sort({ createdAt: -1, _id: -1 }).lean();
      const now = clock();
      return coupons.map(coupon => toCoupon(coupon, now));
    },
    async create(scope, input) {
      await requireCourse(scope, true);
      const now = clock();
      if (input.expiresAt <= now) throw new ApiError(400, 'COUPON_EXPIRY_INVALID', 'Choose a future expiration date');
      try {
        return toCoupon(await InstructorCoupon.create({ courseId: scope.courseId, ...input }), now);
      } catch (error) {
        if (error?.code === 11000) throw new ApiError(409, 'COUPON_CODE_EXISTS', 'This course already has that code');
        throw error;
      }
    },
    async disable(scope, couponId) {
      await requireCourse(scope);
      const filter = { _id: couponId, courseId: scope.courseId };
      const coupon = await InstructorCoupon.findOneAndUpdate({ ...filter, disabledAt: null },
        { $set: { disabledAt: clock() } }, { returnDocument: 'after' }).lean()
        ?? await InstructorCoupon.findOne(filter).lean();
      if (!coupon) throw new ApiError(404, 'COUPON_NOT_FOUND', 'Coupon was not found');
      return toCoupon(coupon, clock());
    },
  });
}
