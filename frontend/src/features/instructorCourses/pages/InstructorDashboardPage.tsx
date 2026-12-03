import {
  BookOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { Card } from 'antd';
import { Link, useNavigate } from 'react-router-dom';
import { useAppSelector } from '@/app/hooks';
import {
  DashboardButton,
  DashboardSkeleton,
  MetricCard,
} from '@/components/dashboard';
import { useListInstructorCoursesQuery } from '@/features/instructorCourses/instructorCoursesApi';
import { InstructorCourseAnalytics } from '@/features/instructorCourses/components/InstructorCourseAnalytics';
import { useTranslation } from '@/i18n';

export default function InstructorDashboardPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const user = useAppSelector((state) => state.auth.user);

  const drafts = useListInstructorCoursesQuery({ status: 'draft', page: 1, limit: 1 });
  const pending = useListInstructorCoursesQuery({ status: 'pending_review', page: 1, limit: 1 });
  const published = useListInstructorCoursesQuery({ status: 'published', page: 1, limit: 20 });
  const rejected = useListInstructorCoursesQuery({ status: 'rejected', page: 1, limit: 1 });
  const unavailable = useListInstructorCoursesQuery({ status: 'unavailable', page: 1, limit: 1 });

  const isLoading =
    drafts.isLoading ||
    pending.isLoading ||
    published.isLoading ||
    rejected.isLoading ||
    unavailable.isLoading;

  if (isLoading) {
    return <DashboardSkeleton rows={5} />;
  }

  const draftCount = drafts.data?.data?.pagination.total ?? 0;
  const pendingCount = pending.data?.data?.pagination.total ?? 0;
  const publishedCount = published.data?.data?.pagination.total ?? 0;
  const attentionCount =
    (rejected.data?.data?.pagination.total ?? 0) +
    (unavailable.data?.data?.pagination.total ?? 0);

  return (
    <div className="space-y-xl">
      <div className="flex flex-wrap items-center justify-between gap-md">
        <div>
          <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-primary">
            {t('instructor.studioEyebrow')}
          </span>
          <h1 className="text-[24px] font-bold text-ink mt-xxs">
            {t('instructor.welcome', { name: user?.name ?? t('statuses.instructor') })}
          </h1>
        </div>
        <DashboardButton
          variant="primary"
          icon={<PlusOutlined />}
          onClick={() => navigate('/instructor/courses/new')}
        >
          {t('instructor.createCourse')}
        </DashboardButton>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-md">
        <MetricCard
          label={t('instructor.draftCourses')}
          value={draftCount}
          icon={<BookOutlined />}
          iconTone="teal"
          to="/instructor/courses?status=draft"
        />
        <MetricCard
          label={t('instructor.pendingReview')}
          value={pendingCount}
          icon={<ClockCircleOutlined />}
          iconTone="blue"
          to="/instructor/courses?status=pending_review"
        />
        <MetricCard
          label={t('instructor.publishedCourses')}
          value={publishedCount}
          icon={<CheckCircleOutlined />}
          iconTone="green"
          to="/instructor/courses?status=published"
        />
        <MetricCard
          label={t('instructor.needsAttention')}
          value={attentionCount}
          icon={<ExclamationCircleOutlined />}
          iconTone="rose"
          to="/instructor/courses?status=rejected"
        />
      </div>

      <InstructorCourseAnalytics />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
        <Card className="rounded-lg shadow-card border-hairline" styles={{ body: { padding: 20 } }}>
          <h2 className="text-[18px] font-semibold text-ink mb-xs">{t('instructor.manageCoursesTitle')}</h2>
          <p className="text-[14px] text-ink-secondary mb-md">
            {t('instructor.manageCoursesDesc')}
          </p>
          <Link to="/instructor/courses">
            <DashboardButton variant="outline">{t('instructor.viewAllCourses')}</DashboardButton>
          </Link>
        </Card>

        <Card className="rounded-lg shadow-card border-hairline" styles={{ body: { padding: 20 } }}>
          <h2 className="text-[18px] font-semibold text-ink mb-xs">{t('instructor.financeTitle')}</h2>
          <p className="text-[14px] text-ink-secondary mb-md">
            {t('instructor.financeDesc')}
          </p>
          <Link to="/instructor/finance">
            <DashboardButton variant="outline">{t('instructor.openFinance')}</DashboardButton>
          </Link>
        </Card>
      </div>
    </div>
  );
}
