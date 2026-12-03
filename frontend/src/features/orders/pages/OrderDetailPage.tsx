import { ArrowLeftOutlined } from '@ant-design/icons';
import { Card, Descriptions } from 'antd';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  DashboardButton,
  DashboardErrorState,
  DashboardSkeleton,
  StatusBadge,
} from '@/components/dashboard';
import { useLiveOrderDetail } from '@/features/orders/ordersApi';
import { REFUND_POLICY_PATH } from '@/features/policies/policyLinks';
import { useTranslation } from '@/i18n';
import { parseApiError } from '@/lib/apiError';
import { formatEgpAmount } from '@/lib/formatters';

export default function OrderDetailPage() {
  const { orderId = '' } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { currentData, isLoading, isFetching, error, refetch, pollingPaused } = useLiveOrderDetail(orderId);

  if (isLoading) {
    return <DashboardSkeleton rows={6} />;
  }

  const payload = currentData?.data;

  if (!payload) {
    const parsed = parseApiError(error, t('orders.orderWasNotFound'));
    return (
      <DashboardErrorState
        title={parsed.status === 404 ? t('orders.orderNotFound') : t('orders.unableToLoadOrder')}
        message={
          parsed.status === 404 ? t('orders.orderWasNotFound') : parsed.message
        }
        onRetry={
          parsed.status === 404 ? () => navigate('/app/orders') : () => refetch()
        }
        retryLabel={parsed.status === 404 ? t('orders.backToOrders') : t('common.retry')}
      />
    );
  }

  const { order, payment } = payload;

  return (
    <div className="space-y-lg max-w-[820px]">
      <Link
        to="/app/orders"
        className="inline-flex items-center gap-xs text-[14px] font-semibold text-primary hover:text-primary-light"
      >
        <ArrowLeftOutlined className="rtl:rotate-180" />
        <span>{t('orders.backToOrders')}</span>
      </Link>

      <Card className="rounded-xxl shadow-card border-hairline" styles={{ body: { padding: 24 } }}>
        <div className="flex flex-wrap items-start justify-between gap-md mb-lg">
          <div>
            <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-primary">
              {t('orders.orderReceipt')}
            </span>
            <h1 className="text-[24px] font-bold text-ink mt-xxs mb-0">
              {order.courseTitle}
            </h1>
          </div>
          <StatusBadge label={order.status} />
        </div>

        <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
          <Descriptions.Item label={t('orders.orderId')}>
            <span className="font-mono text-[13px]">{order.id}</span>
          </Descriptions.Item>
          <Descriptions.Item label={t('orders.amount')}>
            <span className="font-bold">{formatEgpAmount(order.amountMinor)}</span>
          </Descriptions.Item>
          {order.coupon && (
            <Descriptions.Item label={t('orders.couponSavings')}>
              {t('orders.couponSavingsValue', {
                code: order.coupon.code,
                discount: formatEgpAmount(order.coupon.discountMinor),
                original: formatEgpAmount(order.coupon.originalAmountMinor),
              })}
            </Descriptions.Item>
          )}
          <Descriptions.Item label={t('orders.created')}>
            {new Date(order.createdAt).toLocaleString()}
          </Descriptions.Item>
          <Descriptions.Item label={t('orders.paidAt')}>
            {order.paidAt ? new Date(order.paidAt).toLocaleString() : '—'}
          </Descriptions.Item>
          <Descriptions.Item label={t('orders.paymentProvider')}>
            {payment?.provider ?? '—'}
          </Descriptions.Item>
          <Descriptions.Item label={t('orders.paymentStatus')}>
            {payment ? <StatusBadge label={payment.status} /> : '—'}
          </Descriptions.Item>
        </Descriptions>

        {order.latestRefund ? (
          <div className="mt-lg rounded-lg bg-surface-subtle border border-border p-md space-y-xs">
            <div className="flex items-center justify-between gap-sm">
              <span className="text-[14px] font-semibold text-ink">{t('orders.refundStatus')}</span>
              <StatusBadge label={order.latestRefund.status} />
            </div>
            <p className="text-[13px] text-ink-secondary m-0">
              {t('orders.refundSummary', {
                amount: formatEgpAmount(order.latestRefund.amountMinor),
                date: new Date(order.latestRefund.createdAt).toLocaleString(),
              })}
            </p>
          </div>
        ) : order.status === 'paid' ? (
          <p className="mt-lg text-[13px] text-ink-muted m-0">
            {t('orders.refundAdminNote')}{' '}
            <Link to={REFUND_POLICY_PATH} className="font-semibold text-primary underline underline-offset-2">
              {t('orders.readRefundPolicy')}
            </Link>
          </p>
        ) : null}

        {order.status === 'pending' && (
          <div className="mt-lg flex flex-wrap items-center justify-between gap-sm">
            {pollingPaused && (
              <p className="m-0 text-[13px] text-ink-secondary">
                {t('orders.confirmationTakingLonger')}
              </p>
            )}
            <DashboardButton variant="secondary" loading={isFetching} onClick={() => void refetch()}>
              {t('orders.refreshStatus')}
            </DashboardButton>
          </div>
        )}

        {order.status === 'paid' && (
          <div className="mt-lg flex justify-end">
            <Link to={`/app/my-courses/${order.courseId}`}>
              <DashboardButton variant="primary">{t('orders.openCourse')}</DashboardButton>
            </Link>
          </div>
        )}
      </Card>
    </div>
  );
}
