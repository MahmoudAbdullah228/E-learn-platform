import { EarningEntry } from '../../models/EarningEntry.js';
import { Order } from '../../models/Order.js';
import { Payment } from '../../models/Payment.js';
import { WebhookEvent } from '../../models/WebhookEvent.js';
import { ApiError } from '../../utils/ApiError.js';
import { grantPaidEnrollment } from '../enrollments/enrollmentReentry.service.js';
import { createFinanceFoundationService } from '../finance/finance.service.js';

const eventType = 'paymob.transaction.succeeded';
const firstInquiryDelayMs = 8_000;
const fastInquiryWindowMs = 5 * 60_000;
const activeCheckoutWindowMs = 65 * 60_000;
const pending = () => new ApiError(503, 'PAYMENT_EVIDENCE_PENDING', 'Paymob checkout association is not ready');
const mismatch = () => new ApiError(409, 'PAYMENT_EVIDENCE_MISMATCH', 'Paymob payment evidence requires review');

export function createPaymobPaymentsService({ provider, clock = () => new Date() }) {
  const finance = createFinanceFoundationService({ clock });
  async function enqueue(payload) {
      if (!payload) return;
      const now = clock();
      try {
        await WebhookEvent.create([{ provider: 'paymob', origin: 'paymob', eventId: payload.transactionId,
          eventType, payload, lastReceivedAt: now, availableAt: now }], { writeConcern: { w: 'majority' } });
      } catch (error) {
        if (error?.code !== 11000) throw error;
        const prior = await WebhookEvent.exists({ provider: 'paymob', eventType, eventId: payload.transactionId,
          'payload.checkoutSessionId': payload.checkoutSessionId, 'payload.amountMinor': payload.amountMinor,
          'payload.currency': payload.currency });
        if (!prior) throw mismatch();
      }
  }
  async function reconcile(payment, signal) {
    if (!provider.inquiryEnabled || !payment.checkoutSessionId) return 'unknown';
    const observedAt = clock();
    const result = await provider.inquire(payment, signal);
    signal.throwIfAborted();
    if (result?.evidence) {
      await enqueue(result.evidence);
      return 'confirming';
    }
    if (!result?.unpaid) return 'unknown';
    return Order.db.transaction(async session => {
      signal.throwIfAborted();
      const order = await Order.findOne({ _id: payment.orderId, status: 'pending', purchaseSlotActive: true,
        expiresAt: { $lte: observedAt } }).session(session);
      if (!order) return 'unknown';
      if (await WebhookEvent.exists({ provider: 'paymob', eventType,
        'payload.checkoutSessionId': payment.checkoutSessionId }).session(session)) return 'confirming';
      const closed = await Payment.updateOne({ _id: payment.id, orderId: order.id, status: 'processing',
        provider: 'paymob', checkoutSessionId: payment.checkoutSessionId, paymentConfirmedAt: null },
      { $set: { status: 'failed', paymobCheckoutUrl: null } }, { session });
      if (!closed.modifiedCount) return 'unknown';
      order.status = 'cancelled';
      order.purchaseSlotActive = false;
      await order.save({ session });
      return 'closed';
    }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
  }
  return Object.freeze({
    reconcile,
    async receive({ body, signature }) {
      await enqueue(provider.verifyCallback(body, signature));
    },
    async recoverNext(signal) {
      if (!provider.inquiryEnabled) return false;
      const now = clock();
      const inquiryLeaseUntil = new Date(now.getTime() + 20_000);
      const payment = await Payment.findOneAndUpdate({ provider: 'paymob', status: 'processing',
        checkoutSessionId: { $type: 'string' }, createdAt: { $lte: new Date(now.getTime() - firstInquiryDelayMs) },
        $or: [{ paymobNextInquiryAt: null }, { paymobNextInquiryAt: { $lte: now } }],
      }, { $set: { paymobNextInquiryAt: inquiryLeaseUntil } }, { sort: { createdAt: -1 }, returnDocument: 'after' })
        .select('checkoutSessionId amountMinor currency orderId createdAt');
      if (!payment) return false;
      const outcome = await reconcile(payment, signal);
      if (outcome === 'unknown') {
        const ageMs = now - payment.createdAt;
        const retryDelayMs = ageMs < fastInquiryWindowMs ? 8_000 : ageMs < activeCheckoutWindowMs ? 20_000 : 3_600_000;
        await Payment.updateOne({ _id: payment.id, status: 'processing', paymobNextInquiryAt: inquiryLeaseUntil },
          { $set: { paymobNextInquiryAt: new Date(clock().getTime() + retryDelayMs) } });
      }
      return outcome !== 'unknown';
    },
    async fulfill({ job, signal }) {
      const checkShutdown = () => signal.throwIfAborted();
      const evidence = job.payload;
      const paymentFilter = { provider: 'paymob', checkoutSessionId: evidence.checkoutSessionId };
      const hint = await Payment.findOne(paymentFilter).select('orderId');
      if (!hint) throw pending();
      const orderHint = await Order.findById(hint.orderId).select('instructorId');
      if (!orderHint) throw mismatch();
      await finance.runForInstructor({ instructorId: String(orderHint.instructorId) }, async ({ session }) => {
        checkShutdown();
        const now = clock();
        const leaseFilter = { _id: job.id, provider: 'paymob', status: 'processing', leaseId: job.leaseId,
          leaseUntil: { $gt: now } };
        const event = await WebhookEvent.updateOne(leaseFilter, { $set: { status: 'processed', processedAt: now,
          leaseId: null, leaseUntil: null, lastError: null } }, { session });
        if (!event.modifiedCount) throw new ApiError(409, 'PAYMENT_EVENT_LEASE_LOST', 'Payment event processing lease expired');
        const payment = await Payment.findOne({ ...paymentFilter, _id: hint.id }).select('+paymobTransactionId').session(session);
        const order = payment && await Order.findOne({ _id: payment.orderId, instructorId: orderHint.instructorId })
          .select('+replacesOrderId').session(session);
        if (!order || payment.amountMinor !== evidence.amountMinor || order.amountMinor !== evidence.amountMinor
            || payment.currency !== evidence.currency || order.currency !== evidence.currency || order.policyVersionId) throw mismatch();
        if (order.status === 'paid' && payment.status === 'succeeded' && payment.paymobTransactionId === evidence.transactionId) return;
        if (order.status !== 'pending' || !order.purchaseSlotActive || payment.status !== 'processing'
            || !(job.createdAt instanceof Date) || job.createdAt < order.createdAt || job.createdAt > now) throw mismatch();

        const paymentChanged = await Payment.updateOne({ _id: payment.id, status: 'processing', paymentConfirmedAt: null },
          { $set: { status: 'succeeded', paymobTransactionId: evidence.transactionId,
          paymobCheckoutUrl: null, checkoutLeaseId: null, checkoutLeaseUntil: null, paidAt: now, paymentConfirmedAt: job.createdAt } }, { session });
        const orderChanged = await Order.updateOne({ _id: order.id, status: 'pending', paymentConfirmedAt: null }, { $set: { status: 'paid', paidAt: now,
          paymentConfirmedAt: job.createdAt } }, { session });
        if (!paymentChanged.modifiedCount || !orderChanged.modifiedCount) throw mismatch();
        checkShutdown();
        await grantPaidEnrollment({ order, session, now });
        await EarningEntry.create([{ instructorId: order.instructorId, orderId: order.id, type: 'sale',
          amountMinor: order.instructorAmountMinor, currency: order.currency, status: 'pending' }], { session });
        checkShutdown();
      });
    },
  });
}
