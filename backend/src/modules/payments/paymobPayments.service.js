import { EarningEntry } from '../../models/EarningEntry.js';
import { Order } from '../../models/Order.js';
import { Payment } from '../../models/Payment.js';
import { WebhookEvent } from '../../models/WebhookEvent.js';
import { ApiError } from '../../utils/ApiError.js';
import { grantPaidEnrollment } from '../enrollments/enrollmentReentry.service.js';
import { createFinanceFoundationService } from '../finance/finance.service.js';

const eventType = 'paymob.transaction.succeeded';
const pending = () => new ApiError(503, 'PAYMENT_EVIDENCE_PENDING', 'Paymob checkout association is not ready');
const mismatch = () => new ApiError(409, 'PAYMENT_EVIDENCE_MISMATCH', 'Paymob payment evidence requires review');

export function createPaymobPaymentsService({ provider, clock = () => new Date() }) {
  const finance = createFinanceFoundationService({ clock });
  return Object.freeze({
    async receive({ body, signature }) {
      const payload = provider.verifyCallback(body, signature);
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
