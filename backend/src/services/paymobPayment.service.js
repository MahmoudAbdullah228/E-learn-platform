import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const origin = 'https://accept.paymob.com';
const positiveInt = z.number().int().positive().safe();
const intentionSchema = z.object({ intention_order_id: positiveInt, client_secret: z.string().min(1).max(4096),
  special_reference: z.string().optional() });
const callbackSchema = z.object({ type: z.literal('TRANSACTION'), obj: z.object({
  amount_cents: positiveInt, created_at: z.string().min(1).max(64), currency: z.literal('EGP'),
  error_occured: z.boolean(), has_parent_transaction: z.boolean(), id: positiveInt, integration_id: positiveInt,
  is_3d_secure: z.boolean(), is_auth: z.boolean(), is_capture: z.boolean(), is_refunded: z.boolean(),
  is_standalone_payment: z.boolean(), is_voided: z.boolean(), is_live: z.literal(false),
  order: z.object({ id: positiveInt }), owner: positiveInt, pending: z.boolean(), success: z.boolean(),
  source_data: z.object({ pan: z.string().nullable(), sub_type: z.string().nullable(), type: z.string() }),
}) });

const unavailable = () => new ApiError(503, 'PAYMENT_METHOD_UNAVAILABLE', 'Paymob test checkout is currently unavailable');
const invalidEvent = () => new ApiError(400, 'INVALID_PAYMENT_EVENT', 'Invalid Paymob payment callback');

export function createPaymobPaymentProvider({ configuration = env, fetchImpl = fetch } = {}) {
  const secret = configuration.PAYMOB_TEST_SECRET_KEY;
  const publicKey = configuration.PAYMOB_TEST_PUBLIC_KEY;
  const signatureKey = configuration.PAYMOB_TEST_HMAC_SECRET;
  const inquiryKey = configuration.PAYMOB_TEST_API_KEY;
  const cardIntegrationId = configuration.PAYMOB_TEST_CARD_INTEGRATION_ID;
  const walletIntegrationId = configuration.PAYMOB_TEST_WALLET_INTEGRATION_ID;
  const paymentMethods = [...new Set([cardIntegrationId, walletIntegrationId].filter(Boolean))];
  const notificationUrl = configuration.PAYMOB_TEST_WEBHOOK_URL;
  const successUrl = configuration.PAYMOB_TEST_RETURN_URL ?? configuration.STRIPE_CHECKOUT_SUCCESS_URL;
  const available = configuration.NODE_ENV !== 'production' && !configuration.REFUND_PROCESSING_ENABLED
    && /^(?:egy_)?sk_test_\S+$/.test(secret ?? '') && /^(?:egy_)?pk_test_\S+$/.test(publicKey ?? '')
    && Boolean(signatureKey && cardIntegrationId && notificationUrl && successUrl && URL.canParse(successUrl))
    && ['https:', 'http:'].includes(new URL(successUrl).protocol);

  return Object.freeze({
    available,
    inquiryEnabled: Boolean(available && inquiryKey),
    async inquire(payment, signal) {
      if (!available || !inquiryKey) throw unavailable();
      const post = (path, body) => fetchImpl(origin + path, {
        method: 'POST', redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const auth = await post('/api/auth/tokens', { api_key: inquiryKey });
      if (!auth.ok) throw unavailable();
      const { token } = await auth.json();
      if (typeof token !== 'string' || !token) throw unavailable();
      const response = await post('/api/ecommerce/orders/transaction_inquiry', {
        auth_token: token, order_id: payment.checkoutSessionId,
      });
      if (response.status === 404) return null;
      if (!response.ok) throw unavailable();
      const raw = await response.json();
      const result = callbackSchema.safeParse({ type: 'TRANSACTION', obj: raw });
      if (!result.success || !paymentMethods.includes(result.data.obj.integration_id)
          || String(raw.order.id) !== payment.checkoutSessionId || raw.amount_cents !== payment.amountMinor
          || raw.currency !== payment.currency || (raw.order.merchant_order_id != null
            && raw.order.merchant_order_id !== String(payment.orderId))) throw invalidEvent();
      if (raw.is_void || raw.is_refund || Number(raw.refunded_amount_cents ?? 0) !== 0) return null;
      const tx = result.data.obj;
      const evidence = successfulEvidence(tx);
      if (evidence) return { evidence };
      if (!tx.success && !tx.pending && tx.is_standalone_payment && !tx.is_auth && !tx.is_capture
          && !tx.is_voided && !tx.is_refunded && !tx.has_parent_transaction
          && raw.order.payment_status === 'UNPAID' && raw.order.paid_amount_cents === 0
          && raw.order.amount_cents === payment.amountMinor && raw.order.currency === payment.currency
          && raw.order.merchant_order_id === String(payment.orderId)) return { unpaid: true };
      return null;
    },
    checkoutSettings() {
      if (!available) throw unavailable();
      return { successUrl, cancelUrl: successUrl, notificationUrl, checkoutExpiresSeconds: 3600 };
    },
    async createCheckoutSession(input, { now, signal }) {
      if (!available) throw unavailable();
      const [firstName, ...rest] = input.customerName.split(/\s+/);
      const redirect = new URL(input.successUrl);
      redirect.searchParams.set('orderId', input.orderId);
      const response = await fetchImpl(`${origin}/v1/intention/`, {
        method: 'POST', redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
        headers: { Authorization: `Token ${secret}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: input.amountMinor, currency: 'EGP', payment_methods: paymentMethods,
          items: [{ name: input.courseTitle, amount: input.amountMinor, quantity: 1 }],
          billing_data: { first_name: firstName, last_name: rest.join(' ') || firstName,
            phone_number: input.phoneNumber, email: input.customerEmail, country: 'EG' },
          special_reference: input.orderId, expiration: input.expiresAtSeconds - Math.floor(now.getTime() / 1000),
          notification_url: input.notificationUrl, redirection_url: redirect.href,
        }),
      });
      if (!response.ok) throw unavailable();
      const result = intentionSchema.safeParse(await response.json());
      if (!result.success || (result.data.special_reference && result.data.special_reference !== input.orderId)) throw unavailable();
      const url = new URL('/unifiedcheckout/', origin);
      url.search = new URLSearchParams({ publicKey, clientSecret: result.data.client_secret }).toString();
      return { id: String(result.data.intention_order_id), url: url.href };
    },
    verifyCallback(body, signature) {
      if (!available) throw unavailable();
      if (body?.type === 'TOKEN') return null;
      const result = callbackSchema.safeParse(body);
      if (!result.success || typeof signature !== 'string' || !/^[a-f\d]{128}$/i.test(signature)) throw invalidEvent();
      const tx = result.data.obj;
      const fields = [tx.amount_cents, tx.created_at, tx.currency, tx.error_occured, tx.has_parent_transaction,
        tx.id, tx.integration_id, tx.is_3d_secure, tx.is_auth, tx.is_capture, tx.is_refunded,
        tx.is_standalone_payment, tx.is_voided, tx.order.id, tx.owner, tx.pending, tx.source_data.pan,
        tx.source_data.sub_type, tx.source_data.type, tx.success];
      const calculated = createHmac('sha512', signatureKey).update(fields.join('')).digest();
      if (!timingSafeEqual(calculated, Buffer.from(signature, 'hex')) || !paymentMethods.includes(tx.integration_id)) throw invalidEvent();
      return successfulEvidence(tx);
    },
  });
}

function successfulEvidence(tx) {
  if (!tx.success || tx.pending || tx.error_occured || tx.is_refunded || tx.is_voided
      || tx.is_auth || tx.has_parent_transaction || !tx.is_standalone_payment) return null;
  return { transactionId: String(tx.id), checkoutSessionId: String(tx.order.id), amountMinor: tx.amount_cents, currency: tx.currency };
}
