import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  DashboardEmptyState,
  DashboardErrorState,
  DashboardSkeleton,
  DataTable,
  SegmentedFilter,
  StatusBadge,
} from '@/components/dashboard';
import {
  useListAdminCourseRevisionsQuery,
  useListAdminCoursesQuery,
  type AdminCourseRevisionSummaryDto,
} from '@/features/adminCourses/adminCoursesApi';
import type { CourseStatus, InstructorCourseDto } from '@/features/instructorCourses/instructorCoursesApi';
import { parseApiError } from '@/lib/apiError';
import { formatEgpPrice } from '@/lib/formatters';
import { useTranslation } from '@/i18n';

type ModerationMode = 'new_courses' | 'revisions';

const VALID_ADMIN_COURSE_STATUSES: CourseStatus[] = [
  'pending_review',
  'published',
  'rejected',
  'unavailable',
  'archived',
];

export default function AdminCoursesPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mode, setMode] = useState<ModerationMode>('new_courses');
  const rawStatus = searchParams.get('status');
  const courseStatus: CourseStatus = VALID_ADMIN_COURSE_STATUSES.includes(rawStatus as CourseStatus)
    ? (rawStatus as CourseStatus)
    : 'pending_review';
  const [page, setPage] = useState(1);

  const {
    data: coursesRes,
    isLoading: isCoursesLoading,
    isError: isCoursesError,
    error: coursesError,
    refetch: refetchCourses,
  } = useListAdminCoursesQuery(
    { status: courseStatus, page, limit: 20 },
    { skip: mode !== 'new_courses' },
  );

  const {
    data: revisionsRes,
    isLoading: isRevisionsLoading,
    isError: isRevisionsError,
    error: revisionsError,
    refetch: refetchRevisions,
  } = useListAdminCourseRevisionsQuery(undefined, {
    skip: mode !== 'revisions',
  });

  const courseColumns: ColumnsType<InstructorCourseDto> = [
    {
      title: t('admin.colNewCourseDraft'),
      dataIndex: 'title',
      key: 'title',
      render: (title: string, record) => (
        <div>
          <div className="flex items-center gap-xs flex-wrap">
            <span className="font-semibold text-ink">{title}</span>
            <StatusBadge label="New Course" tone="teal" />
          </div>
          <p className="text-[12px] text-ink-muted m-0">/{record.slug}</p>
        </div>
      ),
    },
    {
      title: t('instructor.colCategory'),
      key: 'category',
      render: (_v, record) => record.category?.name ?? t('statuses.unavailable'),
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
      key: 'action',
      render: (_v, record) => (
        <Link
          to={`/admin/courses/${record.id}`}
          className="text-[14px] font-semibold text-primary hover:text-primary-light"
        >
          {t('admin.inspectAndModerate')}
        </Link>
      ),
    },
  ];

  const revisionColumns: ColumnsType<AdminCourseRevisionSummaryDto> = [
    {
      title: t('admin.colPublishedRevision'),
      key: 'title',
      render: (_v, record) => (
        <div>
          <div className="flex items-center gap-xs flex-wrap">
            <span className="font-semibold text-ink">
              {typeof record.metadata.title === 'string'
                ? record.metadata.title
                : `${t('orders.course')} ${record.courseId.slice(-6)}`}
            </span>
            <StatusBadge
              label={t('admin.revisionOfPublished', { number: record.number })}
              tone="teal"
            />
          </div>
          <p className="text-[12px] text-ink-muted m-0">
            {t('admin.courseIdLabel', { id: record.courseId })}
          </p>
        </div>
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
      key: 'action',
      render: (_v, record) => (
        <Link
          to={`/admin/courses/${record.courseId}/revisions?revisionId=${encodeURIComponent(record.id)}`}
          className="text-[14px] font-semibold text-primary hover:text-primary-light"
        >
          {t('admin.reviewRevisionDiff')}
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div>
          <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-primary">
            {t('admin.contentModerationEyebrow')}
          </span>
          <h1 className="text-[24px] font-bold text-ink mt-xxs">
            {t('admin.coursesAndRevisionsTitle')}
          </h1>
        </div>

        <SegmentedFilter<ModerationMode>
          value={mode}
          onChange={setMode}
          options={[
            { label: t('admin.newCourseSubmissions'), value: 'new_courses' },
            { label: t('admin.publishedCourseRevisions'), value: 'revisions' },
          ]}
        />
      </div>

      {mode === 'new_courses' ? (
        <div className="space-y-md">
          <div className="overflow-x-auto pb-xxs">
            <SegmentedFilter<CourseStatus>
              value={courseStatus}
              onChange={(val) => {
                setSearchParams((prev) => {
                  const next = new URLSearchParams(prev);
                  next.set('status', val);
                  return next;
                });
                setPage(1);
              }}
              options={[
                { label: t('instructor.tabPendingReview'), value: 'pending_review' },
                { label: t('instructor.tabPublished'), value: 'published' },
                { label: t('instructor.tabRejected'), value: 'rejected' },
                { label: t('instructor.tabUnavailable'), value: 'unavailable' },
                { label: t('instructor.tabArchived'), value: 'archived' },
              ]}
            />
          </div>

          {isCoursesLoading ? (
            <DashboardSkeleton rows={6} />
          ) : isCoursesError ? (
            <DashboardErrorState
              message={parseApiError(coursesError).message}
              onRetry={() => refetchCourses()}
            />
          ) : (coursesRes?.data?.courses ?? []).length === 0 ? (
            <DashboardEmptyState
              title={t('instructor.noCoursesStatus', {
                status: t(`statuses.${courseStatus}`),
              })}
              description={t('admin.noNewCourseDraftsDesc')}
            />
          ) : (
            <DataTable<InstructorCourseDto>
              rowKey="id"
              columns={courseColumns}
              dataSource={coursesRes?.data?.courses ?? []}
              pagination={
                coursesRes?.data?.pagination
                  ? {
                      current: coursesRes.data.pagination.page,
                      pageSize: coursesRes.data.pagination.limit,
                      total: coursesRes.data.pagination.total,
                      onChange: (nextPage) => setPage(nextPage),
                    }
                  : false
              }
            />
          )}
        </div>
      ) : isRevisionsLoading ? (
        <DashboardSkeleton rows={5} />
      ) : isRevisionsError ? (
        <DashboardErrorState
          message={parseApiError(revisionsError).message}
          onRetry={() => refetchRevisions()}
        />
      ) : (revisionsRes?.data?.items ?? []).length === 0 ? (
        <DashboardEmptyState
          title={t('admin.noPendingRevisionsTitle')}
          description={t('admin.noPendingRevisionsDesc')}
        />
      ) : (
        <DataTable<AdminCourseRevisionSummaryDto>
          rowKey="id"
          columns={revisionColumns}
          dataSource={revisionsRes?.data?.items ?? []}
          pagination={false}
        />
      )}
    </div>
  );
}
