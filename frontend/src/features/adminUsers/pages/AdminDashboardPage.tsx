import {
  AuditOutlined,
  BookOutlined,
  CheckCircleOutlined,
  DollarOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { Card } from 'antd';
import { Link } from 'react-router-dom';
import {
  DashboardButton,
  DashboardErrorState,
  DashboardSkeleton,
  MetricCard,
} from '@/components/dashboard';
import { useGetAdminDashboardQuery } from '@/features/adminUsers/adminUsersApi';
import { parseApiError } from '@/lib/apiError';
import { formatEgpAmount } from '@/lib/formatters';
import { useTranslation } from '@/i18n';

export default function AdminDashboardPage() {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useGetAdminDashboardQuery({
    currency: 'EGP',
  });

  if (isLoading) {
    return <DashboardSkeleton rows={6} />;
  }

  if (isError || !data?.data) {
    return (
      <DashboardErrorState
        message={parseApiError(error, t('admin.unableToLoadDashboard')).message}
        onRetry={() => refetch()}
      />
    );
  }

  const { users, courses, finance } = data.data;

  return (
    <div className="space-y-xl">
      <div>
        <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-primary">
          {t('admin.overviewEyebrow')}
        </span>
        <h1 className="text-[24px] font-bold text-ink mt-xxs">
          {t('admin.dashboardTitle')}
        </h1>
      </div>

      {/* Operations metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-md">
        <MetricCard
          label={t('admin.pendingApplications')}
          value={users.pendingApplications}
          icon={<AuditOutlined />}
          iconTone="teal"
          to="/admin/instructor-applications?status=pending"
        />
        <MetricCard
          label={t('admin.pendingCourseReviews')}
          value={courses.pendingReview}
          icon={<BookOutlined />}
          iconTone="blue"
          to="/admin/courses?status=pending_review"
        />
        <MetricCard
          label={t('admin.publishedCourses')}
          value={courses.published}
          icon={<CheckCircleOutlined />}
          iconTone="green"
          to="/admin/courses?status=published"
        />
        <MetricCard
          label={t('admin.activeUsers')}
          value={users.active}
          icon={<TeamOutlined />}
          iconTone="teal"
        />
      </div>

      {/* Finance metrics (30-day default window) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-md">
        <MetricCard
          label={t('admin.netSales30d')}
          value={formatEgpAmount(finance.netSalesMinor)}
          icon={<DollarOutlined />}
          iconTone="green"
        />
        <MetricCard
          label={t('admin.platformCommissionNet')}
          value={formatEgpAmount(finance.platformCommissionNetMinor)}
          icon={<DollarOutlined />}
          iconTone="teal"
        />
        <MetricCard
          label={t('admin.eligibleUnpaidEarnings')}
          value={formatEgpAmount(finance.eligibleAvailableMinor)}
          icon={<DollarOutlined />}
          iconTone="blue"
        />
        <MetricCard
          label={t('admin.activeFinancialHolds')}
          value={finance.activeHoldCount}
          icon={<AuditOutlined />}
          iconTone="rose"
        />
      </div>

      {/* Quick queues */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-md">
        <Card className="rounded-lg shadow-card border-hairline" styles={{ body: { padding: 20 } }}>
          <h2 className="text-[18px] font-semibold text-ink mb-xs">
            {t('admin.instructorApplicationsCard')}
          </h2>
          <p className="text-[14px] text-ink-secondary mb-md">
            {t('admin.pendingApplicationsCount', {
              count: users.pendingApplications,
            })}
          </p>
          <Link to="/admin/instructor-applications">
            <DashboardButton variant="primary">
              {t('admin.reviewApplications')}
            </DashboardButton>
          </Link>
        </Card>

        <Card className="rounded-lg shadow-card border-hairline" styles={{ body: { padding: 20 } }}>
          <h2 className="text-[18px] font-semibold text-ink mb-xs">
            {t('admin.courseModerationCard')}
          </h2>
          <p className="text-[14px] text-ink-secondary mb-md">
            {t('admin.pendingReviewsCount', { count: courses.pendingReview })}
          </p>
          <Link to="/admin/courses">
            <DashboardButton variant="primary">
              {t('admin.reviewCourses')}
            </DashboardButton>
          </Link>
        </Card>

        <Card className="rounded-lg shadow-card border-hairline" styles={{ body: { padding: 20 } }}>
          <h2 className="text-[18px] font-semibold text-ink mb-xs">
            {t('admin.financeRefundsCard')}
          </h2>
          <p className="text-[14px] text-ink-secondary mb-md">
            {t('admin.financeRefundsDesc')}
          </p>
          <Link to="/admin/finance">
            <DashboardButton variant="outline">
              {t('admin.openFinanceConsole')}
            </DashboardButton>
          </Link>
        </Card>
      </div>
    </div>
  );
}
