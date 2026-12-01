import { randomUUID } from 'node:crypto';

import mongoose from 'mongoose';

import { Course } from '../../models/Course.js';
import { Enrollment } from '../../models/Enrollment.js';
import { Order } from '../../models/Order.js';
import { Payment } from '../../models/Payment.js';
import { User } from '../../models/User.js';
import { ApiError } from '../../utils/ApiError.js';
import { splitCourseRevenue } from '../../utils/money.js';
import { toCheckoutOrder } from './checkout.presenter.js';
import { publicCourseFilter } from '../courses/courseAccess.policy.js';
import { FinancialPolicyVersion } from '../../models/FinancialPolicyVersion.js';
import { env } from '../../config/env.js';
import { refundReentrySource } from '../enrollments/enrollmentReentry.service.js';
import { couponCommissionBps, toCouponQuote } from '../instructorCoupons/coupon.policy.js';
import { quoteCoupon } from '../instructorCoupons/couponPricing.service.js';

const transactionOptions = { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } };
const leaseMs = 120_000;
const minimumCreateWindowMs = 30 * 60 * 1000;
const maximumCoursePriceMinor = 999_999_999_999;
const paymentFields = '+checkoutRequest +checkoutSessionId +paymentIntentId +paymobCheckoutUrl +paymobCreateAttemptedAt';

function pending() {
  return new ApiError(409, 'PAYMENT_PENDING', 'A payment is still being prepared or confirmed');
}

function reconciliationRequired() {
  return new ApiError(503, 'PAYMENT_RECONCILIATION_REQUIRED',
    'The previous payment attempt needs reconciliation before another can be started');
}

function providerMismatch() {
  return new ApiError(409, 'CHECKOUT_PROVIDER_MISMATCH',
    'An open checkout already exists with another payment method. Resume the original checkout or retry after it expires.');
}

function assertCouponAmount(expected, actual) {
  if (expected !== actual) throw new ApiError(409, 'COUPON_PRICE_CHANGED', 'The price changed. Apply the coupon again.');
}

function assertSessionMatches(session, order, payment) {
  const expectedId = payment.checkoutSessionId;
  if (!session || session.orderId !== order.id || session.metadataOrderId !== order.id
      || session.currency !== order.currency || session.amountMinor !== order.amountMinor
      || (expectedId && session.id !== expectedId)
      || !(session.expiresAt instanceof Date)
      || session.expiresAt.getTime() !== order.expiresAt.getTime()) {
    throw reconciliationRequired();
  }
}

function checkoutReturnUrl(baseUrl, orderId) {
  const url = new URL(baseUrl);
  url.searchParams.set('orderId', orderId.toString());
  return url.href;
}

export function createCheckoutService({ provider, paymob, reconcilePaymob, clock = () => new Date(),
  shutdownTimeoutMs = 10_000, requireFinancialPolicy = env.REFUND_PROCESSING_ENABLED }) {
  const transaction = work => mongoose.connection.transaction(work, transactionOptions);
  const controller = new AbortController();
  const { signal } = controller;
  const running = new Set();

  function waitForProvider(operation) {
    signal.throwIfAborted();
    return new Promise((resolve, reject) => {
      const onAbort = () => reject(signal.reason);
      signal.addEventListener('abort', onAbort, { once: true });
      Promise.resolve().then(() => { signal.throwIfAborted(); return operation(); })
        .then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
    });
  }

  async function reserve({ studentId, courseId, couponCode, expectedAmountMinor, providerName, phoneNumber }) {
    return transaction(async session => {
      signal.throwIfAborted();
      const student = await User.findOneAndUpdate({ _id: studentId, status: 'active',
        emailVerifiedAt: { $ne: null }, roles: 'student' },
        { $inc: { checkoutRevision: 1 } }, { session, timestamps: false }).select('_id email name');
      signal.throwIfAborted();
      if (!student) throw new ApiError(403, 'CHECKOUT_NOT_ALLOWED',
        'A verified active student account is required');
      const course = await Course.findOneAndUpdate(publicCourseFilter({ _id: courseId }),
        { $inc: { checkoutRevision: 1 } }, { session, timestamps: false });
      signal.throwIfAborted();
      if (!course) throw new ApiError(404, 'COURSE_NOT_FOUND', 'Course was not found');
      if (course.instructorId.toString() === studentId.toString()) {
        throw new ApiError(403, 'OWN_COURSE_PURCHASE_NOT_ALLOWED', 'You cannot buy your own course');
      }
      const enrolled = await Enrollment.findOne({ studentId, courseId }).session(session);
      signal.throwIfAborted();
      if (enrolled?.status === 'active') throw new ApiError(409, 'COURSE_ALREADY_ENROLLED',
        'You are already enrolled in this course');
      const replacesOrderId = enrolled ? await refundReentrySource({ enrollment: enrolled, session }) : null;
      const existing = await Order.findOne({ studentId, courseId, purchaseSlotActive: true })
        .session(session);
      signal.throwIfAborted();
      if (existing) {
        if (existing.status === 'paid') throw new ApiError(409, 'COURSE_ALREADY_ENROLLED',
          'This course has already been purchased');
        if (existing.status !== 'pending') throw reconciliationRequired();
        const payment = await Payment.findOne({ orderId: existing.id })
          .select(paymentFields).session(session);
        signal.throwIfAborted();
        if (!payment) throw reconciliationRequired();
        return { order: existing, payment, created: false };
      }
      if (course.priceMinor === 0) throw new ApiError(409, 'FREE_COURSE_CHECKOUT_NOT_ALLOWED',
        'Free courses do not use payment checkout');
      if (course.priceMinor > maximumCoursePriceMinor) throw new ApiError(409, 'COURSE_PRICE_UNSUPPORTED',
        'The course price exceeds the payment provider limit');
      if (!couponCode && await Order.exists({ studentId, status: 'pending', 'coupon.couponId': { $exists: true } }).session(session)) {
        throw new ApiError(409, 'COUPON_CHECKOUT_PENDING', 'Finish or resolve your open coupon checkout first');
      }
      if (providerName === 'paymob' && !phoneNumber) throw new ApiError(400, 'PAYMENT_PHONE_REQUIRED',
        'Enter a valid Egyptian mobile number for Paymob checkout');
      const settings = (providerName === 'paymob' ? paymob : provider).checkoutSettings();
      // Persist a small first-request buffer beyond Stripe's 30-minute minimum.
      const expiresAtSeconds = Math.floor(clock().getTime() / 1000)
        + Math.min(settings.checkoutExpiresSeconds + 120, 86_400);
      const orderId = new mongoose.Types.ObjectId();
      const idempotencyKey = `checkout:${orderId}`;
      const createdAt = clock();
      const coupon = couponCode ? await quoteCoupon({ studentId, course, code: couponCode,
        now: createdAt, session, reserve: true }) : undefined;
      const amountMinor = course.priceMinor - (coupon?.discountMinor ?? 0);
      if (coupon) assertCouponAmount(expectedAmountMinor, amountMinor);
      const policy = providerName === 'stripe' ? await FinancialPolicyVersion.findOne({ effectiveFrom: { $lte: createdAt } })
        .sort({ effectiveFrom: -1 }).session(session) : null;
      if (policy) await policy.validate();
      if (requireFinancialPolicy && !policy) throw new ApiError(503, 'FINANCIAL_POLICY_NOT_CONFIGURED',
        'A reviewed financial policy must be activated before checkout');
      const [order] = await Order.create([{ _id: orderId, studentId, courseId,
        instructorId: course.instructorId, courseTitleSnapshot: course.title,
        amountMinor, currency: course.currency, coupon,
        ...splitCourseRevenue(amountMinor, coupon ? couponCommissionBps : undefined), expiresAt: new Date(expiresAtSeconds * 1000),
        createdAt, replacesOrderId, policyVersionId: policy?._id ?? null, refundWindowSeconds: policy?.refundWindowSeconds ?? null,
      }], { session });
      signal.throwIfAborted();
      const [payment] = await Payment.create([{ orderId, provider: providerName, amountMinor: order.amountMinor,
        currency: order.currency, idempotencyKey,
        checkoutRequest: { orderId: order.id, courseTitle: order.courseTitleSnapshot,
          amountMinor: order.amountMinor, customerEmail: student.email, idempotencyKey,
          expiresAtSeconds,
          successUrl: checkoutReturnUrl(settings.successUrl, orderId),
          cancelUrl: checkoutReturnUrl(settings.cancelUrl, orderId),
          ...(providerName === 'paymob' ? { customerName: student.name,
            phoneNumber: phoneNumber.startsWith('0') ? `+20${phoneNumber.slice(1)}` : phoneNumber,
            notificationUrl: settings.notificationUrl } : {}) },
      }], { session });
      signal.throwIfAborted();
      return { order, payment, created: true };
    });
  }

  async function processAttempt({ order, payment, created }, { couponCode, expectedAmountMinor, providerName }) {
    signal.throwIfAborted();
    const now = clock();
    const switchingProvider = payment.provider !== providerName;
    if (payment.provider === 'paymob' && order.expiresAt <= now) {
      const outcome = await reconcilePaymob?.(payment, signal);
      if (outcome === 'closed') return { closed: true };
      if (outcome === 'confirming') throw pending();
      throw reconciliationRequired();
    }
    if (switchingProvider && (payment.provider !== 'stripe' || (!payment.checkoutSessionId && order.expiresAt > now))) {
      throw providerMismatch();
    }
    const leaseId = randomUUID();
    const claimed = await Payment.findOneAndUpdate({ _id: payment.id,
      status: { $in: ['created', 'processing'] },
      $or: [{ checkoutLeaseUntil: null }, { checkoutLeaseUntil: { $lte: now } }],
    }, { $set: { checkoutLeaseId: leaseId, checkoutLeaseUntil: new Date(now.getTime() + leaseMs) } },
    { returnDocument: 'after' }).select(paymentFields);
    signal.throwIfAborted();
    if (!claimed) throw pending();
    try {
      if (claimed.provider === 'paymob') {
        if (order.coupon?.code !== couponCode) throw new ApiError(409, 'CHECKOUT_COUPON_MISMATCH',
          'An open checkout already exists with different pricing. Use the original coupon selection.');
        if (couponCode) assertCouponAmount(expectedAmountMinor, order.amountMinor);
        if (order.expiresAt <= now) throw reconciliationRequired();
        let checkoutUrl = claimed.paymobCheckoutUrl;
        if (!checkoutUrl) {
          // Paymob documents a merchant reference, but no retry-idempotency guarantee for Intention creation.
          const attempted = await Payment.updateOne({ _id: claimed.id, checkoutLeaseId: leaseId,
            paymobCreateAttemptedAt: null, checkoutLeaseUntil: { $gt: clock() } },
          { $set: { paymobCreateAttemptedAt: now } });
          if (!attempted.modifiedCount) throw reconciliationRequired();
          const intention = await waitForProvider(() => paymob.createCheckoutSession(claimed.checkoutRequest.toObject(), { now, signal }));
          const linked = await Payment.updateOne({ _id: claimed.id, checkoutLeaseId: leaseId,
            checkoutSessionId: null, checkoutLeaseUntil: { $gt: clock() } },
          { $set: { checkoutSessionId: intention.id, paymobCheckoutUrl: intention.url, status: 'processing' } });
          if (!linked.modifiedCount) throw reconciliationRequired();
          checkoutUrl = intention.url;
        }
        return { created, data: { order: toCheckoutOrder(order), checkoutUrl, expiresAt: order.expiresAt } };
      }
      let session;
      if (claimed.checkoutSessionId) {
        session = await waitForProvider(() => provider.retrieveCheckoutSession(claimed.checkoutSessionId));
      } else if (!switchingProvider && order.expiresAt.getTime() - now.getTime() > minimumCreateWindowMs) {
        session = await waitForProvider(() => provider.createCheckoutSession(claimed.checkoutRequest.toObject()));
      } else {
        // Never reuse a potentially pruned Stripe idempotency key after a long outage.
        session = await waitForProvider(() => provider.findCheckoutSession({ orderId: order.id,
          createdAfter: Math.floor(order.createdAt.getTime() / 1000) - 60,
          createdBefore: Math.floor(order.expiresAt.getTime() / 1000) }));
        if (!session) throw reconciliationRequired();
      }
      assertSessionMatches(session, order, claimed);
      signal.throwIfAborted();
      const linked = await Payment.updateOne({ _id: claimed.id, checkoutLeaseId: leaseId,
        checkoutLeaseUntil: { $gt: clock() }, status: { $in: ['created', 'processing'] },
        $or: [{ checkoutSessionId: null }, { checkoutSessionId: session.id }],
      }, { $set: { checkoutSessionId: session.id, status: 'processing' } });
      signal.throwIfAborted();
      if (!linked.matchedCount) throw pending();
      if (session.status === 'expired' && session.paymentStatus === 'unpaid'
          && (!session.paymentIntentId || session.paymentIntentStatus === 'canceled')) {
        await transaction(async dbSession => {
          signal.throwIfAborted();
          const closed = await Payment.updateOne({ _id: claimed.id, checkoutLeaseId: leaseId,
            status: 'processing', checkoutSessionId: session.id },
          { $set: { status: 'failed' } }, { session: dbSession });
          signal.throwIfAborted();
          if (!closed.modifiedCount) throw pending();
          const released = await Order.updateOne({ _id: order.id, status: 'pending',
            purchaseSlotActive: true }, { $set: { status: 'cancelled', purchaseSlotActive: false } },
          { session: dbSession });
          signal.throwIfAborted();
          if (!released.modifiedCount) throw pending();
        });
        return { closed: true };
      }
      if (switchingProvider) throw providerMismatch();
      if (session.status !== 'open' || session.paymentStatus !== 'unpaid'
          || session.expiresAt <= clock()) throw pending();
      if (order.coupon?.code !== couponCode) throw new ApiError(409, 'CHECKOUT_COUPON_MISMATCH',
        'An open checkout already exists with different pricing. Use the original coupon selection or wait for it to expire.');
      if (couponCode) assertCouponAmount(expectedAmountMinor, order.amountMinor);
      return { created, data: { order: toCheckoutOrder(order), checkoutUrl: session.url,
        expiresAt: session.expiresAt } };
    } catch (error) {
      signal.throwIfAborted();
      if (error?.code === 'PAYMENT_AMOUNT_UNSUPPORTED' && !claimed.checkoutSessionId) {
        await transaction(async dbSession => {
          signal.throwIfAborted();
          const failed = await Payment.updateOne({ _id: claimed.id, checkoutLeaseId: leaseId,
            status: 'created', checkoutSessionId: null },
          { $set: { status: 'failed' } }, { session: dbSession });
          signal.throwIfAborted();
          if (!failed.modifiedCount) throw reconciliationRequired();
          const released = await Order.updateOne({ _id: order.id, status: 'pending',
            purchaseSlotActive: true }, { $set: { status: 'failed', purchaseSlotActive: false } },
          { session: dbSession });
          signal.throwIfAborted();
          if (!released.modifiedCount) throw reconciliationRequired();
        });
      }
      throw error;
    } finally {
      if (!signal.aborted) {
        await Payment.updateOne({ _id: claimed.id, checkoutLeaseId: leaseId },
          { $set: { checkoutLeaseId: null, checkoutLeaseUntil: null } });
      }
    }
  }

  return Object.freeze({
    paymentMethods() {
      let stripeAvailable = true;
      try { provider.checkoutSettings(); }
      catch (error) {
        if (error?.code !== 'PAYMENT_PROVIDER_UNAVAILABLE') throw error;
        stripeAvailable = false;
      }
      return [
        { market: 'egypt', provider: 'paymob', available: Boolean(paymob?.available) && !requireFinancialPolicy },
        { market: 'international', provider: 'stripe', available: stripeAvailable },
      ];
    },
    async quote({ studentId, courseId, code }) {
      const now = clock();
      const course = await Course.findOne(publicCourseFilter({ _id: courseId, priceMinor: { $gt: 0 } })).lean();
      if (!course) throw new ApiError(404, 'COURSE_NOT_FOUND', 'Paid course was not found');
      if (course.priceMinor > maximumCoursePriceMinor) throw new ApiError(409, 'COURSE_PRICE_UNSUPPORTED',
        'The course price exceeds the payment provider limit');
      if (String(course.instructorId) === String(studentId)) {
        throw new ApiError(403, 'OWN_COURSE_PURCHASE_NOT_ALLOWED', 'You cannot buy your own course');
      }
      if (await Enrollment.exists({ studentId, courseId, status: 'active' })) {
        throw new ApiError(409, 'COURSE_ALREADY_ENROLLED', 'You are already enrolled in this course');
      }
      const existing = await Order.findOne({ studentId, courseId, status: 'pending',
        purchaseSlotActive: true, 'coupon.code': code }).lean();
      if (existing) return toCouponQuote(existing.coupon);
      return toCouponQuote(await quoteCoupon({ studentId, course, code, now }));
    },
    async checkout(input) {
      signal.throwIfAborted();
      const providerName = input.paymentMarket === 'egypt' ? 'paymob' : 'stripe';
      if (providerName === 'paymob' && (!paymob?.available || requireFinancialPolicy)) {
        throw new ApiError(503, 'PAYMENT_METHOD_UNAVAILABLE', 'Paymob checkout is currently unavailable');
      }
      const work = (async () => {
        const attemptInput = { ...input, providerName };
        // At most one confirmed expired attempt is replaced during a request.
        for (let attempt = 0; attempt < 2; attempt += 1) {
          const result = await processAttempt(await reserve(attemptInput), attemptInput);
          if (!result.closed) return result;
        }
        throw pending();
      })();
      running.add(work);
      try { return await work; }
      finally { running.delete(work); }
    },
    async stop() {
      controller.abort(new ApiError(503, 'SERVICE_SHUTTING_DOWN', 'The API is shutting down'));
      let deadline;
      try {
        await Promise.race([Promise.allSettled([...running]), new Promise(resolve => {
          deadline = setTimeout(resolve, shutdownTimeoutMs);
        })]);
      } finally { clearTimeout(deadline); }
    },
  });
}
