import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import { Alert, Descriptions, Tabs } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import {
  DashboardButton,
  DashboardEmptyState,
  DashboardErrorState,
  DashboardModal,
  DashboardSkeleton,
  DataTable,
  MetricCard,
  StatusBadge,
} from '@/components/dashboard';
import {
  useGetInstructorFinanceSummaryQuery,
  useGetInstructorPayoutDetailQuery,
  useListInstructorEarningsQuery,
  useListInstructorPayoutsQuery,
  useListInstructorSalesQuery,
  type InstructorEarningDto,
  type InstructorPayoutDto,
  type InstructorSaleDto,
} from '@/features/instructorFinance/instructorFinanceApi';
import { useTranslation } from '@/i18n';
import { parseApiError } from '@/lib/apiError';
import { formatEgpAmount } from '@/lib/formatters';

export default function InstructorFinancePage() {
  const { t } = useTranslation();
  const [salesCursor, setSalesCursor] = useState<string | undefined>();
  const [earningsCursor, setEarningsCursor] = useState<string | undefined>();
  const [payoutsCursor, setPayoutsCursor] = useState<string | undefined>();
  const [selectedPayoutId, setSelectedPayoutId] = useState<string | null>(null);

  const summaryQuery = useGetInstructorFinanceSummaryQuery({ currency: 'EGP' });
  const salesQuery = useListInstructorSalesQuery({ cursor: salesCursor, limit: 20 });
  const earningsQuery = useListInstructorEarningsQuery({
    cursor: earningsCursor,
    limit: 20,
  });
  const payoutsQuery = useListInstructorPayoutsQuery({
    cursor: payoutsCursor,
    limit: 20,
  });
  const payoutDetailQuery = useGetInstructorPayoutDetailQuery(selectedPayoutId ?? '', {
    skip: !selectedPayoutId,
  });

  if (summaryQuery.isLoading) {
    return <DashboardSkeleton rows={6} />;
  }

  if (summaryQuery.isError || !summaryQuery.data?.data) {
    return (
      <DashboardErrorState
        message={
          parseApiError(summaryQuery.error, t('instructor.unableToLoadFinance')).message
        }
        onRetry={() => summaryQuery.refetch()}
      />
    );
  }

  const summary = summaryQuery.data.data.summary;

  const salesColumns: ColumnsType<InstructorSaleDto> = [
    {
      title: t('orders.course'),
      dataIndex: 'courseTitle',
      key: 'courseTitle',
      render: (val: string) => <span className="font-semibold text-ink">{val}</span>,
    },
    {
      title: t('instructor.colGross'),
      dataIndex: 'amountMinor',
      key: 'amountMinor',
      render: (val: number) => formatEgpAmount(val),
    },
    {
      title: t('instructor.colPlatformFee'),
      dataIndex: 'platformCommissionMinor',
      key: 'platformCommissionMinor',
      render: (val: number) => (
        <span className="text-ink-muted">{formatEgpAmount(val)}</span>
      ),
    },
    {
      title: t('instructor.colYourShare'),
      dataIndex: 'instructorEarnedMinor',
      key: 'instructorEarnedMinor',
      render: (val: number) => (
        <span className="font-bold text-ink">{formatEgpAmount(val)}</span>
      ),
    },
    {
      title: t('orders.status'),
      dataIndex: 'status',
      key: 'status',
      render: (val: string) => <StatusBadge label={val} />,
    },
    {
      title: t('orders.paidAt'),
      dataIndex: 'paidAt',
      key: 'paidAt',
      render: (val: string) => new Date(val).toLocaleDateString(),
    },
  ];

  const earningsColumns: ColumnsType<InstructorEarningDto> = [
    {
      title: t('instructor.colType'),
      dataIndex: 'type',
      key: 'type',
      render: (val: string) => (
        <StatusBadge label={val.replace('_', ' ')} tone={val === 'sale' ? 'teal' : 'error'} />
      ),
    },
    {
      title: t('orders.amount'),
      dataIndex: 'amountMinor',
      key: 'amountMinor',
      render: (val: number) => (
        <span className="font-bold text-ink">{formatEgpAmount(val)}</span>
      ),
    },
    {
      title: t('orders.status'),
      dataIndex: 'status',
      key: 'status',
      render: (val: string) => <StatusBadge label={val.replace(/_/g, ' ')} />,
    },
    {
      title: t('instructor.colEligibleAt'),
      dataIndex: 'eligibleAt',
      key: 'eligibleAt',
      render: (val: string | null) =>
        val ? new Date(val).toLocaleDateString() : '—',
    },
    {
      title: t('orders.created'),
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (val: string) => new Date(val).toLocaleDateString(),
    },
  ];

  const payoutsColumns: ColumnsType<InstructorPayoutDto> = [
    {
      title: t('instructor.colPayoutId'),
      dataIndex: 'id',
      key: 'id',
      render: (id: string) => (
        <span className="font-mono text-[13px]">{id.slice(-8).toUpperCase()}</span>
      ),
    },
    {
      title: t('orders.amount'),
      dataIndex: 'amountMinor',
      key: 'amountMinor',
      render: (val: number) => (
        <span className="font-bold text-ink">{formatEgpAmount(val)}</span>
      ),
    },
    {
      title: t('instructor.colLines'),
      dataIndex: 'lineCount',
      key: 'lineCount',
    },
    {
      title: t('orders.status'),
      dataIndex: 'status',
      key: 'status',
      render: (val: string) => <StatusBadge label={val} />,
    },
    {
      title: t('instructor.colPeriod'),
      key: 'period',
      render: (_v, r) =>
        `${new Date(r.periodStart).toLocaleDateString()} – ${new Date(r.periodEnd).toLocaleDateString()}`,
    },
    {
      title: t('orders.action'),
      key: 'action',
      render: (_v, r) => (
        <DashboardButton
          variant="link-action"
          onClick={() => setSelectedPayoutId(r.id)}
        >
          {t('student.viewDetails')}
        </DashboardButton>
      ),
    },
  ];

  const payoutDetail = payoutDetailQuery.data?.data?.payout;

  return (
    <div className="space-y-xl">
      <div>
        <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-primary">
          {t('instructor.revenueEyebrow')}
        </span>
        <h1 className="text-[24px] font-bold text-ink mt-xxs">
          {t('instructor.instructorFinanceTitle')}
        </h1>
      </div>

      {summary.hasActiveHolds && (
        <Alert
          type="warning"
          showIcon
          title={t('instructor.activeHoldsTitle', { count: summary.activeHoldCount })}
          description={t('instructor.activeHoldsDesc')}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-md">
        <MetricCard
          label={t('instructor.netEarned30d')}
          value={formatEgpAmount(summary.instructorEarnedNetMinor)}
          icon={<DollarOutlined />}
          iconTone="teal"
        />
        <MetricCard
          label={t('instructor.pendingRefundWindow')}
          value={formatEgpAmount(summary.pendingMinor)}
          icon={<ClockCircleOutlined />}
          iconTone="blue"
        />
        <MetricCard
          label={t('instructor.eligibleAvailable')}
          value={formatEgpAmount(summary.eligibleAvailableMinor)}
          icon={<WalletOutlined />}
          iconTone="green"
        />
        <MetricCard
          label={t('instructor.paidSettlements30d')}
          value={formatEgpAmount(summary.paidPayoutsMinor)}
          icon={<CheckCircleOutlined />}
          iconTone="green"
        />
      </div>

      <Tabs
        items={[
          {
            key: 'sales',
            label: t('instructor.tabSales'),
            children: salesQuery.isLoading ? (
              <DashboardSkeleton rows={5} />
            ) : salesQuery.isError ? (
              <DashboardErrorState
                message={parseApiError(salesQuery.error).message}
                onRetry={() => salesQuery.refetch()}
              />
            ) : (salesQuery.data?.data?.sales ?? []).length === 0 ? (
              <DashboardEmptyState title={t('instructor.noSalesYet')} />
            ) : (
              <div className="space-y-sm">
                <DataTable<InstructorSaleDto>
                  rowKey="id"
                  columns={salesColumns}
                  dataSource={salesQuery.data?.data?.sales ?? []}
                  pagination={false}
                />
                <div className="flex justify-end gap-xs">
                  {salesCursor && (
                    <DashboardButton
                      variant="secondary"
                      onClick={() => setSalesCursor(undefined)}
                    >
                      {t('common.firstPage')}
                    </DashboardButton>
                  )}
                  {salesQuery.data?.data?.pagination.hasMore &&
                    salesQuery.data.data.pagination.nextCursor && (
                      <DashboardButton
                        variant="primary"
                        onClick={() =>
                          setSalesCursor(
                            salesQuery.data?.data?.pagination.nextCursor ?? undefined,
                          )
                        }
                      >
                        {t('common.nextPage')}
                      </DashboardButton>
                    )}
                </div>
              </div>
            ),
          },
          {
            key: 'earnings',
            label: t('instructor.tabEarningsLedger'),
            children: earningsQuery.isLoading ? (
              <DashboardSkeleton rows={5} />
            ) : earningsQuery.isError ? (
              <DashboardErrorState
                message={parseApiError(earningsQuery.error).message}
                onRetry={() => earningsQuery.refetch()}
              />
            ) : (earningsQuery.data?.data?.earnings ?? []).length === 0 ? (
              <DashboardEmptyState title={t('instructor.noEarningsYet')} />
            ) : (
              <div className="space-y-sm">
                <DataTable<InstructorEarningDto>
                  rowKey="id"
                  columns={earningsColumns}
                  dataSource={earningsQuery.data?.data?.earnings ?? []}
                  pagination={false}
                />
                <div className="flex justify-end gap-xs">
                  {earningsCursor && (
                    <DashboardButton
                      variant="secondary"
                      onClick={() => setEarningsCursor(undefined)}
                    >
                      {t('common.firstPage')}
                    </DashboardButton>
                  )}
                  {earningsQuery.data?.data?.pagination.hasMore &&
                    earningsQuery.data.data.pagination.nextCursor && (
                      <DashboardButton
                        variant="primary"
                        onClick={() =>
                          setEarningsCursor(
                            earningsQuery.data?.data?.pagination.nextCursor ??
                              undefined,
                          )
                        }
                      >
                        {t('common.nextPage')}
                      </DashboardButton>
                    )}
                </div>
              </div>
            ),
          },
          {
            key: 'payouts',
            label: t('instructor.tabPayoutHistory'),
            children: payoutsQuery.isLoading ? (
              <DashboardSkeleton rows={5} />
            ) : payoutsQuery.isError ? (
              <DashboardErrorState
                message={parseApiError(payoutsQuery.error).message}
                onRetry={() => payoutsQuery.refetch()}
              />
            ) : (payoutsQuery.data?.data?.payouts ?? []).length === 0 ? (
              <DashboardEmptyState title={t('instructor.noPayoutsYet')} />
            ) : (
              <div className="space-y-sm">
                <DataTable<InstructorPayoutDto>
                  rowKey="id"
                  columns={payoutsColumns}
                  dataSource={payoutsQuery.data?.data?.payouts ?? []}
                  pagination={false}
                />
                <div className="flex justify-end gap-xs">
                  {payoutsCursor && (
                    <DashboardButton
                      variant="secondary"
                      onClick={() => setPayoutsCursor(undefined)}
                    >
                      {t('common.firstPage')}
                    </DashboardButton>
                  )}
                  {payoutsQuery.data?.data?.pagination.hasMore &&
                    payoutsQuery.data.data.pagination.nextCursor && (
                      <DashboardButton
                        variant="primary"
                        onClick={() =>
                          setPayoutsCursor(
                            payoutsQuery.data?.data?.pagination.nextCursor ??
                              undefined,
                          )
                        }
                      >
                        {t('common.nextPage')}
                      </DashboardButton>
                    )}
                </div>
              </div>
            ),
          },
        ]}
      />

      <DashboardModal
        open={Boolean(selectedPayoutId)}
        onCancel={() => setSelectedPayoutId(null)}
        title={t('instructor.payoutStatement')}
        width={640}
      >
        {payoutDetailQuery.isLoading || !payoutDetail ? (
          <DashboardSkeleton rows={4} />
        ) : (
          <div className="space-y-md pt-sm">
            <Descriptions column={2} bordered size="small">
              <Descriptions.Item label={t('orders.status')}>
                <StatusBadge label={payoutDetail.status} />
              </Descriptions.Item>
              <Descriptions.Item label={t('instructor.totalAmount')}>
                <span className="font-bold">
                  {formatEgpAmount(payoutDetail.amountMinor)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label={t('instructor.colLines')}>
                {payoutDetail.lineCount}
              </Descriptions.Item>
              <Descriptions.Item label={t('orders.paidAt')}>
                {payoutDetail.paidAt
                  ? new Date(payoutDetail.paidAt).toLocaleString()
                  : '—'}
              </Descriptions.Item>
            </Descriptions>

            <div className="space-y-xs">
              <p className="text-[13px] font-semibold text-ink m-0">
                {t('instructor.includedLedgerItems')}
              </p>
              {payoutDetail.items.map((item) => (
                <div
                  key={item.earningEntryId}
                  className="flex items-center justify-between text-[13px] rounded-md border border-border px-sm py-xs"
                >
                  <span className="font-mono text-[12px]">
                    {item.earningEntryId} ({item.type})
                  </span>
                  <span className="font-bold">
                    {formatEgpAmount(item.amountMinor)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </DashboardModal>
    </div>
  );
}
