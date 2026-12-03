import { CheckCircleOutlined, ClockCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import { Card, Space } from 'antd';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { baseApi } from '@/app/baseApi';
import { useAppDispatch } from '@/app/hooks';
import {
  DashboardButton,
  DashboardEmptyState,
  DashboardErrorState,
  DashboardSkeleton,
  StatusBadge,
} from '@/components/dashboard';
import { PENDING_ORDER_STORAGE_KEY } from '@/features/courseDetails/pages/CourseDetailsPage';
import { useLiveOrderDetail } from '@/features/orders/ordersApi';
import { useTranslation } from '@/i18n';
import { parseApiError } from '@/lib/apiError';
import { formatEgpAmount } from '@/lib/formatters';

interface CheckoutReturnPageProps {
  mode: 'success' | 'cancel';
}

export default function CheckoutReturnPage({ mode }: CheckoutReturnPageProps) {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [orderId] = useState<string | null>(() => {
    const fromQuery = searchParams.get('orderId');
    if (fromQuery) return fromQuery;
    try {
      return sessionStorage.getItem(PENDING_ORDER_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const { currentData, isLoading, isFetching, error, refetch, pollingPaused } = useLiveOrderDetail(orderId ?? '');
  const order = currentData?.data.order;

  useEffect(() => {
    if (order?.status === 'paid') {
      dispatch(baseApi.util.invalidateTags(['Enrollment']));
      try {
        sessionStorage.removeItem(PENDING_ORDER_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
  }, [dispatch, order?.status]);

  if (!orderId) {
    return (
      <DashboardEmptyState
        title={
          mode === 'cancel'
            ? t('orders.youLeftCheckout')
            : t('orders.noPendingOrder')
        }
        description={t('orders.checkOrderHistoryDesc')}
        actionLabel={t('orders.viewOrderHistory')}
        onAction={() => {
          window.location.assign('/app/orders');
        }}
      />
    );
  }

  if (isLoading) {
    return <DashboardSkeleton rows={4} />;
  }

  if (!order) {
    const parsed = parseApiError(error, t('orders.unableToCheckOrder'));
    return <DashboardErrorState message={parsed.message} onRetry={() => refetch()} />;
  }

  return (
    <div className="max-w-[680px] mx-auto space-y-lg">
      <Card className="rounded-xxl shadow-raised border-hairline" styles={{ body: { padding: 32 } }}>
        <div className="space-y-lg">
          <div className="flex items-start justify-between gap-md flex-wrap">
            <div className="space-y-xs">
              <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-primary">
                {t('orders.orderVerification')}
              </span>
              <h1 className="text-[24px] font-bold text-ink m-0">
                {order.status === 'paid'
                  ? t('orders.paymentConfirmed')
                  : mode === 'cancel' && order.status === 'pending'
                    ? t('orders.leftCheckoutPending')
                    : order.status === 'pending'
                      ? t('orders.confirmingPayment')
                      : t('orders.orderStatusUpdated')}
              </h1>
            </div>
            <StatusBadge label={order.status} />
          </div>

          <div className="rounded-lg bg-surface-subtle border border-border p-md space-y-xs text-[14px]">
            <div className="flex justify-between gap-md">
              <span className="text-ink-muted">{t('orders.course')}</span>
              <span className="font-semibold text-ink text-end">{order.courseTitle}</span>
            </div>
            <div className="flex justify-between gap-md">
              <span className="text-ink-muted">{t('orders.orderId')}</span>
              <span className="font-mono text-[13px] text-ink">{order.id}</span>
            </div>
            <div className="flex justify-between gap-md">
              <span className="text-ink-muted">{t('orders.amount')}</span>
              <span className="font-bold text-ink">{formatEgpAmount(order.amountMinor)}</span>
            </div>
          </div>

          {order.status === 'paid' ? (
            <div className="space-y-md">
              <div className="flex items-center gap-xs text-[14px] text-success-strong font-medium">
                <CheckCircleOutlined />
                <span>{t('orders.enrollmentActiveReady')}</span>
              </div>
              <Space wrap>
                <Link to={`/app/my-courses/${order.courseId}`}>
                  <DashboardButton variant="primary">{t('orders.openCourse')}</DashboardButton>
                </Link>
                <Link to="/app/my-courses">
                  <DashboardButton variant="secondary">{t('nav.myCourses')}</DashboardButton>
                </Link>
              </Space>
            </div>
          ) : order.status === 'pending' ? (
            <div className="space-y-md">
              <div className="flex items-start gap-xs text-[14px] text-ink-secondary">
                <ClockCircleOutlined className="text-primary mt-1" />
                <span>
                  {pollingPaused
                    ? t('orders.confirmationLongerCheckout')
                    : t('orders.checkingPaymentNote')}
                </span>
              </div>
              <Space wrap>
                <DashboardButton
                  variant="primary"
                  icon={<ReloadOutlined />}
                  loading={isFetching}
                  onClick={() => void refetch()}
                >
                  {t('orders.refreshStatus')}
                </DashboardButton>
                <Link to="/app/orders">
                  <DashboardButton variant="secondary">{t('orders.orderHistory')}</DashboardButton>
                </Link>
              </Space>
            </div>
          ) : (
            <div className="space-y-md">
              <p className="text-[14px] text-ink-secondary m-0">
                {t('orders.orderMarkedAs', { status: t(`statuses.${order.status.toLowerCase()}`) })}
              </p>
              <Space wrap>
                <Link to={`/app/orders/${order.id}`}>
                  <DashboardButton variant="primary">{t('orders.viewOrderDetails')}</DashboardButton>
                </Link>
                <Link to="/courses">
                  <DashboardButton variant="secondary">{t('public.browseCourses')}</DashboardButton>
                </Link>
              </Space>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
