import { useEffect, useState } from 'react';
import { baseApi } from '@/app/baseApi';
import type { CheckoutOrderDto } from '@/features/checkout/checkoutApi';
import type { ApiSuccessEnvelope, PaginationDto } from '@/types/api';

export interface OrderRefundSummaryDto {
  id: string;
  kind: string;
  status: string;
  amountMinor: number;
  currency: string;
  createdAt: string;
  completedAt: string | null;
}

export interface StudentOrderDto extends CheckoutOrderDto {
  paidAt: string | null;
  latestRefund: OrderRefundSummaryDto | null;
}

export interface OrderPaymentDto {
  id: string;
  provider: string;
  status: string;
  amountMinor: number;
  currency: string;
  paidAt: string | null;
}

export const ordersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listMyOrders: builder.query<
      ApiSuccessEnvelope<{ orders: StudentOrderDto[]; pagination: PaginationDto }>,
      { status?: string; page?: number; limit?: number } | void
    >({
      query: (params) => {
        const queryParams: Record<string, string | number> = {
          page: params?.page ?? 1,
          limit: params?.limit ?? 20,
        };
        if (params?.status && params.status !== 'all') {
          queryParams.status = params.status;
        }
        return {
          url: '/users/me/orders',
          params: queryParams,
        };
      },
      providesTags: ['Order'],
    }),
    getMyOrderDetail: builder.query<
      ApiSuccessEnvelope<{ order: StudentOrderDto; payment: OrderPaymentDto | null }>,
      string
    >({
      query: (orderId) => `/users/me/orders/${encodeURIComponent(orderId)}`,
      providesTags: (_res, _err, orderId) => [{ type: 'Order', id: orderId }],
    }),
  }),
});

export const { useListMyOrdersQuery, useGetMyOrderDetailQuery } = ordersApi;

const FAST_POLLING_WINDOW_MS = 60_000;
export const ORDER_POLLING_WINDOW_MS = 180_000;

export function useLiveOrderDetail(orderId: string) {
  const { currentData } = ordersApi.endpoints.getMyOrderDetail.useQueryState(orderId, { skip: !orderId });
  const pending = currentData?.data.order.status === 'pending';
  const [polling, setPolling] = useState<{ orderId: string; interval: number }>();
  const interval = polling?.orderId === orderId ? polling.interval : 3_000;
  const pollingPaused = pending && interval === 0;

  useEffect(() => {
    if (!orderId || !pending) return;
    const slowTimer = window.setTimeout(() => {
      setPolling({ orderId, interval: 10_000 });
    }, FAST_POLLING_WINDOW_MS);
    const stopTimer = window.setTimeout(() => {
      setPolling({ orderId, interval: 0 });
    }, ORDER_POLLING_WINDOW_MS);

    return () => {
      window.clearTimeout(slowTimer);
      window.clearTimeout(stopTimer);
    };
  }, [orderId, pending]);

  const query = useGetMyOrderDetailQuery(orderId, {
    skip: !orderId,
    pollingInterval: pending ? interval : 0,
    refetchOnMountOrArgChange: true,
    refetchOnFocus: !pollingPaused,
    refetchOnReconnect: !pollingPaused,
  });
  return { ...query, pollingPaused };
}
