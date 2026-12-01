import { baseApi } from '@/app/baseApi';
import type { ApiSuccessEnvelope } from '@/types/api';

export interface CheckoutOrderDto {
  id: string;
  courseId: string;
  courseTitle: string;
  amountMinor: number;
  currency: string;
  status: 'pending' | 'paid' | 'failed' | 'expired' | 'refunded' | string;
  expiresAt: string;
  createdAt: string;
  coupon?: CouponQuoteDto;
}

export interface CheckoutResponseData {
  checkoutUrl: string;
  order: CheckoutOrderDto;
}

export type PaymentMarket = 'egypt' | 'international';
export interface CheckoutPaymentMethod {
  market: PaymentMarket;
  provider: 'paymob' | 'stripe';
  available: boolean;
}

export interface CouponQuoteDto {
  code: string;
  originalAmountMinor: number;
  discountMinor: number;
  amountMinor: number;
}

export interface EnrollmentDto {
  id: string;
  courseId: string;
  sourceOrderId: string | null;
  status: 'active' | 'revoked';
  enrolledAt: string;
  completedAt: string | null;
  revokedAt: string | null;
  revocationReason: 'refund' | 'restricted' | null;
  lastLessonId: string | null;
}

export const checkoutApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listCheckoutPaymentMethods: builder.query<ApiSuccessEnvelope<{ methods: CheckoutPaymentMethod[] }>, void>({
      query: () => '/courses/checkout/payment-methods',
    }),
    startCourseCheckout: builder.mutation<
      ApiSuccessEnvelope<CheckoutResponseData>,
      string | { courseId: string; coupon?: CouponQuoteDto; paymentMarket?: PaymentMarket; phoneNumber?: string }
    >({
      query: (input) => ({
        url: `/courses/${encodeURIComponent(typeof input === 'string' ? input : input.courseId)}/checkout`,
        method: 'POST',
        body: typeof input === 'string' ? {} : {
          paymentMarket: input.paymentMarket,
          phoneNumber: input.phoneNumber,
          ...(input.coupon ? { couponCode: input.coupon.code, expectedAmountMinor: input.coupon.amountMinor } : {}),
        },
      }),
      invalidatesTags: ['Order'],
    }),
    quoteCourseCoupon: builder.query<ApiSuccessEnvelope<{ quote: CouponQuoteDto }>, { courseId: string; code: string }>({
      query: ({ courseId, code }) => ({
        url: `/courses/${encodeURIComponent(courseId)}/checkout/coupon`, method: 'POST', body: { code },
      }),
      keepUnusedDataFor: 0,
    }),
    enrollFreeCourse: builder.mutation<
      ApiSuccessEnvelope<{ enrollment: EnrollmentDto }>,
      string
    >({
      query: (courseId) => ({
        url: `/courses/${encodeURIComponent(courseId)}/enroll`,
        method: 'POST',
        body: {},
      }),
      invalidatesTags: ['Enrollment'],
    }),
  }),
});

export const {
  useListCheckoutPaymentMethodsQuery,
  useStartCourseCheckoutMutation,
  useQuoteCourseCouponQuery,
  useEnrollFreeCourseMutation,
} = checkoutApi;
