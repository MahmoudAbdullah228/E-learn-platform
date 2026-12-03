import { PlusOutlined } from '@ant-design/icons';
import { Space } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  DashboardButton,
  DashboardEmptyState,
  DashboardErrorState,
  DashboardSkeleton,
  DataTable,
  SegmentedFilter,
  StatusBadge,
} from '@/components/dashboard';
import {
  useListInstructorCoursesQuery,
  type CourseStatus,
  type InstructorCourseDto,
} from '@/features/instructorCourses/instructorCoursesApi';
import { useTranslation } from '@/i18n';
import { parseApiError } from '@/lib/apiError';
import { formatEgpPrice } from '@/lib/formatters';

const VALID_STATUSES: CourseStatus[] = [
  'draft',
  'pending_review',
  'published',
  'rejected',
  'unavailable',
  'archived',
];

export default function InstructorCoursesPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawStatus = searchParams.get('status');
  const status: CourseStatus = VALID_STATUSES.includes(rawStatus as CourseStatus)
    ? (rawStatus as CourseStatus)
    : 'draft';
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } =
    useListInstructorCoursesQuery({ status, page, limit: 20 });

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

  const courses = data?.data?.courses ?? [];
  const pagination = data?.data?.pagination;

  const columns: ColumnsType<InstructorCourseDto> = [
    {
      title: t('instructor.colTitle'),
      dataIndex: 'title',
      key: 'title',
      render: (title: string, record) => (
        <div>
          <p className="font-semibold text-ink m-0">{title}</p>
          <p className="text-[12px] text-ink-muted m-0">/{record.slug}</p>
        </div>
      ),
    },
    {
      title: t('instructor.colCategory'),
      key: 'category',
      render: (_v, record) => record.category?.name ?? t('instructor.unavailableCategory'),
    },
    {
      title: t('instructor.colPrice'),
      dataIndex: 'priceMinor',
      key: 'priceMinor',
      render: (priceMinor: number) => (
        <span className="font-bold text-ink">{formatEgpPrice(priceMinor)}</span>
      ),
    },
    {
      title: t('instructor.colStatus'),
      dataIndex: 'status',
      key: 'status',
      render: (val: string) => <StatusBadge label={val.replace('_', ' ')} />,
    },
    {
      title: t('instructor.colActions'),
      key: 'actions',
      render: (_v, record) => (
        <Space size="middle">
          <Link
            to={`/instructor/courses/${record.id}/edit`}
            className="text-[14px] font-semibold text-primary hover:text-primary-light"
          >
            {record.status === 'draft' ? t('instructor.editDetails') : t('instructor.viewManage')}
          </Link>
          <Link
            to={`/instructor/courses/${record.id}/curriculum`}
            className="text-[14px] font-semibold text-ink-nav hover:text-primary"
          >
            {t('instructor.curriculum')}
          </Link>
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-xl">
      <div className="flex flex-wrap items-center justify-between gap-md">
        <div>
          <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-primary">
            {t('instructor.courseAuthoringEyebrow')}
          </span>
          <h1 className="text-[24px] font-bold text-ink mt-xxs">{t('instructor.myCoursesTitle')}</h1>
        </div>
        <DashboardButton
          variant="primary"
          icon={<PlusOutlined />}
          onClick={() => navigate('/instructor/courses/new')}
        >
          {t('instructor.newDraftCourse')}
        </DashboardButton>
      </div>

      <div className="overflow-x-auto pb-xxs">
        <SegmentedFilter<CourseStatus>
          value={status}
          onChange={(val) => {
            setSearchParams((prev) => {
              const next = new URLSearchParams(prev);
              next.set('status', val);
              return next;
            });
            setPage(1);
          }}
          options={[
            { label: t('instructor.tabDrafts'), value: 'draft' },
            { label: t('instructor.tabPendingReview'), value: 'pending_review' },
            { label: t('instructor.tabPublished'), value: 'published' },
            { label: t('instructor.tabRejected'), value: 'rejected' },
            { label: t('instructor.tabUnavailable'), value: 'unavailable' },
            { label: t('instructor.tabArchived'), value: 'archived' },
          ]}
        />
      </div>

      {courses.length === 0 ? (
        <DashboardEmptyState
          title={t('instructor.noCoursesStatus', { status: t(`statuses.${status}`) })}
          description={
            status === 'draft'
              ? t('instructor.noDraftsDesc')
              : t('instructor.noOtherStatusDesc')
          }
          actionLabel={status === 'draft' ? t('instructor.createDraftCourse') : undefined}
          onAction={
            status === 'draft' ? () => navigate('/instructor/courses/new') : undefined
          }
        />
      ) : (
        <DataTable<InstructorCourseDto>
          rowKey="id"
          columns={columns}
          dataSource={courses}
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
