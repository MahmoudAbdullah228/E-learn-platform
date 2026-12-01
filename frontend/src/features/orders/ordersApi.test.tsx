import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useLiveOrderDetail } from './ordersApi';

const { useOrderState, useOrderQuery } = vi.hoisted(() => ({
  useOrderState: vi.fn(),
  useOrderQuery: vi.fn(),
}));

vi.mock('@/app/baseApi', () => ({
  baseApi: {
    injectEndpoints: () => ({
      endpoints: { getMyOrderDetail: { useQueryState: useOrderState } },
      useGetMyOrderDetailQuery: useOrderQuery,
    }),
  },
}));

it('slows pending checks, stops after three minutes, and leaves manual refresh available', () => {
  vi.useFakeTimers();
  const refetch = vi.fn();
  useOrderQuery.mockReturnValue({ refetch });
  useOrderState.mockReturnValue({ currentData: { data: { order: { status: 'pending' } } } });
  const { result, rerender, unmount } = renderHook(({ id }) => useLiveOrderDetail(id),
    { initialProps: { id: 'first' } });

  try {
    expect(useOrderQuery).toHaveBeenLastCalledWith('first', expect.objectContaining({ pollingInterval: 3000 }));

    act(() => { vi.advanceTimersByTime(60_000); });
    expect(useOrderQuery).toHaveBeenLastCalledWith('first', expect.objectContaining({ pollingInterval: 10000 }));

    act(() => { vi.advanceTimersByTime(120_000); });
    expect(result.current.pollingPaused).toBe(true);
    expect(useOrderQuery).toHaveBeenLastCalledWith('first', expect.objectContaining({
      pollingInterval: 0,
      refetchOnFocus: false,
      refetchOnReconnect: false,
    }));
    result.current.refetch();
    expect(refetch).toHaveBeenCalledOnce();

    rerender({ id: 'second' });
    expect(useOrderQuery).toHaveBeenLastCalledWith('second', expect.objectContaining({ pollingInterval: 3000 }));
    useOrderState.mockReturnValue({ currentData: { data: { order: { status: 'paid' } } } });
    rerender({ id: 'second' });
    expect(useOrderQuery).toHaveBeenLastCalledWith('second', expect.objectContaining({ pollingInterval: 0 }));
  } finally {
    unmount();
    vi.useRealTimers();
  }
});
