import { baseApi } from '@/app/baseApi';
import type { ApiSuccessEnvelope } from '@/types/api';

export interface InstructorCouponDto {
  id: string;
  code: string;
  expiresAt: string;
  maxUses: number;
  disabledAt: string | null;
  status: 'active' | 'expired' | 'disabled';
}

const couponsPath = (courseId: string) => `/instructor/courses/${encodeURIComponent(courseId)}/coupons`;
const tags = (courseId: string) => [{ type: 'InstructorCoupon' as const, id: courseId }];

const instructorCouponsApi = baseApi.injectEndpoints({
  endpoints: builder => ({
    listInstructorCoupons: builder.query<ApiSuccessEnvelope<{ coupons: InstructorCouponDto[] }>, string>({
      query: couponsPath,
      providesTags: (_result, _error, courseId) => tags(courseId),
    }),
    createInstructorCoupon: builder.mutation<ApiSuccessEnvelope<{ coupon: InstructorCouponDto }>, {
      courseId: string; code: string; expiresAt: string; maxUses: number;
    }>({
      query: ({ courseId, ...body }) => ({ url: couponsPath(courseId), method: 'POST', body }),
      invalidatesTags: (result, _error, { courseId }) => result ? tags(courseId) : [],
    }),
    disableInstructorCoupon: builder.mutation<ApiSuccessEnvelope<{ coupon: InstructorCouponDto }>, { courseId: string; couponId: string }>({
      query: ({ courseId, couponId }) => ({ url: `${couponsPath(courseId)}/${encodeURIComponent(couponId)}`, method: 'PATCH', body: {} }),
      invalidatesTags: (result, _error, { courseId }) => result ? tags(courseId) : [],
    }),
  }),
});

export const { useListInstructorCouponsQuery, useCreateInstructorCouponMutation, useDisableInstructorCouponMutation } = instructorCouponsApi;
