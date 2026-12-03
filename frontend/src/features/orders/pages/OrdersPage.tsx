import { Select } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DashboardEmptyState,
  DashboardErrorState,
  DashboardSkeleton,
  DataTable,
  StatusBadge,
} from '@/components/dashboard';
import {
  ordersApi,
  ORDER_POLLING_WINDOW_MS,
  useListMyOrdersQuery,
  type StudentOrderDto,
} from '@/features/orders/ordersApi';
import { useTranslation } from '@/i18n';
import { parseApiError } from '@/lib/apiError';
import { formatEgpAmount } from '@/lib/formatters';

export default function OrdersPage() {
  const { t } = useTranslation();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [page, setPage] = useState(1);

  const query = { status: statusFilter, page, limit: 20 };
  const { currentData } = ordersApi.endpoints.listMyOrders.useQueryState(query);
  const hasRecentPending = currentData?.data.orders.some(order =>
    order.status === 'pending' && Date.now() - Date.parse(order.createdAt) < ORDER_POLLING_WINDOW_MS,
  );
  const { data, isLoading, isError, error, refetch } = useListMyOrdersQuery(query, {
    pollingInterval: hasRecentPending ? 5_000 : 0,
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  });

  if (isLoading) {
    return <DashboardSkeleton rows={6} />;
  }

  if (isError) {
    return (
      <DashboardErrorState
        message={parseApiError(error).message}
        onRetry={() => refetch()}
      />
    );
  }

  const orders = data?.data?.orders ?? [];
  const pagination = data?.data?.pagination;

  const columns: ColumnsType<StudentOrderDto> = [
    {
      title: t('orders.orderId'),
      dataIndex: 'id',
      key: 'id',
      render: (id: string) => (
        <span className="font-mono text-[13px] text-ink">{id.slice(-8).toUpperCase()}</span>
      ),
    },
    {
      title: t('orders.course'),
      dataIndex: 'courseTitle',
      key: 'courseTitle',
      render: (title: string) => (
        <span className="font-semibold text-ink">{title}</span>
      ),
    },
    {
      title: t('orders.amount'),
      dataIndex: 'amountMinor',
      key: 'amountMinor',
      render: (amountMinor: number) => (
        <span className="font-bold text-ink">{formatEgpAmount(amountMinor)}</span>
      ),
    },
    {
      title: t('orders.status'),
      dataIndex: 'status',
      key: 'status',
      render: (status: string, record) => (
        <div className="flex items-center gap-xs flex-wrap">
          <StatusBadge label={status} />
          {record.latestRefund && (
            <StatusBadge
              label={t('orders.refundPrefix', {
                status: t(`statuses.${record.latestRefund.status.toLowerCase()}`),
              })}
              tone={record.latestRefund.status === 'succeeded' ? 'success' : record.latestRefund.status === 'failed' ? 'error' : 'teal'}
            />
          )}
        </div>
      ),
    },
    {
      title: t('orders.date'),
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (createdAt: string) => (
        <span className="text-[13px] text-ink-muted">
          {new Date(createdAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      title: t('orders.action'),
      key: 'action',
      render: (_val, record) => (
        <Link
          to={`/app/orders/${record.id}`}
          className="text-[14px] font-semibold text-primary hover:text-primary-light"
        >
          {t('orders.viewOrder')}
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-xl">
      <div>
        <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-primary">
          {t('orders.billingEyebrow')}
        </span>
        <h1 className="text-[24px] font-bold text-ink mt-xxs">{t('orders.orderHistory')}</h1>
      </div>

      {orders.length === 0 && statusFilter === 'all' ? (
        <DashboardEmptyState
          title={t('orders.noOrdersYet')}
          description={t('orders.noOrdersDesc')}
        />
      ) : (
        <DataTable<StudentOrderDto>
          rowKey="id"
          columns={columns}
          dataSource={orders}
          toolbarRight={
            <Select
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
              style={{ width: 160 }}
              options={[
                { label: t('common.allStatuses'), value: 'all' },
                { label: t('statuses.paid'), value: 'paid' },
                { label: t('statuses.pending'), value: 'pending' },
                { label: t('statuses.failed'), value: 'failed' },
                { label: t('statuses.revoked'), value: 'refunded' },
              ]}
            />
          }
          pagination={
            pagination
              ? {
                  current: pagination.page,
                  pageSize: pagination.limit,
                  total: pagination.total,
                  onChange: (nextPage) => setPage(nextPage),
                }
              : false
          }
        />
      )}
    </div>
  );
}
