import { ArrowLeftOutlined } from '@ant-design/icons';
import { Alert, Card, Descriptions, Input, Space } from 'antd';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CurriculumSection,
  DashboardButton,
  DashboardErrorState,
  DashboardSkeleton,
  StatusBadge,
  useDashboardNotify,
} from '@/components/dashboard';
import {
  useArchiveAdminCourseMutation,
  useChangeAdminCourseAccessPolicyMutation,
  useGetAdminCourseDetailQuery,
  useReviewAdminCourseMutation,
} from '@/features/adminCourses/adminCoursesApi';
import { parseApiError } from '@/lib/apiError';
import { formatEgpPrice } from '@/lib/formatters';
import { useTranslation } from '@/i18n';
import { rejectionReasonSchema } from '@/lib/validation';

export default function AdminCourseDetailPage() {
  const { courseId = '' } = useParams();
  const { message } = useDashboardNotify();
  const { t, lang } = useTranslation();

  const { data, isLoading, isError, error, refetch } =
    useGetAdminCourseDetailQuery(courseId, { skip: !courseId });

  const [reviewCourse, { isLoading: isReviewing }] =
    useReviewAdminCourseMutation();
  const [archiveCourse, { isLoading: isArchiving }] =
    useArchiveAdminCourseMutation();
  const [changeAccessPolicy, { isLoading: isChangingAccess }] =
    useChangeAdminCourseAccessPolicyMutation();

  const [rejectReason, setRejectReason] = useState('');
  const [adminActionReason, setAdminActionReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  if (isLoading) {
    return <DashboardSkeleton rows={7} />;
  }

  const payload = data?.data;

  if (isError || !payload) {
    return (
      <DashboardErrorState
        message={parseApiError(error, t('public.courseWasNotFound')).message}
        onRetry={() => refetch()}
      />
    );
  }

  const { course, instructor, sections, reviewEvents } = payload;

  const handleApprove = async () => {
    setActionError(null);
    try {
      await reviewCourse({
        courseId: course.id,
        body: { decision: 'approve' },
      }).unwrap();
      void message.success(t('admin.courseApprovedToast'));
    } catch (err) {
      const parsed = parseApiError(err);
      setActionError(parsed.message);
      if (parsed.code === 'INVALID_COURSE_STATE') void refetch();
    }
  };

  const handleReject = async () => {
    setActionError(null);
    const parsedReason = rejectionReasonSchema.safeParse(rejectReason);
    if (!parsedReason.success) {
      setActionError(parsedReason.error.issues[0]?.message ?? t('admin.invalidReason'));
      return;
    }
    try {
      await reviewCourse({
        courseId: course.id,
        body: { decision: 'reject', reason: parsedReason.data },
      }).unwrap();
      setRejectReason('');
      void message.success(t('admin.courseRejectedToast'));
    } catch (err) {
      const parsed = parseApiError(err);
      setActionError(parsed.message);
      if (parsed.code === 'INVALID_COURSE_STATE') void refetch();
    }
  };

  const validateAdminReason = (): string | null => {
    const trimmed = adminActionReason.trim();
    if (trimmed.length < 10 || trimmed.length > 500) {
      setActionError(t('admin.adminReasonLengthError'));
      return null;
    }
    return trimmed;
  };

  const handleArchive = async () => {
    setActionError(null);
    const reason = validateAdminReason();
    if (!reason) return;
    try {
      await archiveCourse({
        courseId: course.id,
        reason,
        expectedRevision: course.revision,
      }).unwrap();
      setAdminActionReason('');
      void message.success(t('admin.courseArchivedToast'));
    } catch (err) {
      setActionError(parseApiError(err).message);
    }
  };

  const handleAccessPolicy = async (accessStatus: 'available' | 'blocked') => {
    setActionError(null);
    const reason = validateAdminReason();
    if (!reason) return;
    try {
      await changeAccessPolicy({
        courseId: course.id,
        accessStatus,
        reason,
        expectedRevision: course.revision,
      }).unwrap();
      setAdminActionReason('');
      void message.success(
        accessStatus === 'blocked'
          ? t('admin.courseBlockedToast')
          : t('admin.courseUnblockedToast'),
      );
    } catch (err) {
      setActionError(parseApiError(err).message);
    }
  };

  const levelDisplay =
    course.level === 'all_levels'
      ? t('public.allLevels')
      : course.level
        ? t(`public.${course.level}`)
        : '—';
  const languageDisplay =
    course.language === 'ar'
      ? t('public.arabic')
      : course.language === 'en'
        ? t('public.english')
        : '—';

  return (
    <div className="space-y-lg max-w-[980px]">
      <Link
        to="/admin/courses"
        className="inline-flex items-center gap-xs text-[13px] font-semibold text-primary hover:text-primary-light"
      >
        <ArrowLeftOutlined className="rtl:rotate-180" />
        <span>{t('instructor.backToCourses')}</span>
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-md">
        <div>
          <div className="flex items-center gap-xs flex-wrap">
            <StatusBadge label="New Course Review" tone="teal" />
            <StatusBadge label={course.status.replace('_', ' ')} />
            <StatusBadge
              label={t('admin.accessLabel', {
                status: t(`statuses.${course.accessStatus}`) || course.accessStatus,
              })}
              tone={course.accessStatus === 'blocked' ? 'error' : 'success'}
            />
          </div>
          <h1 className="text-[24px] font-bold text-ink mt-xs mb-0">
            {course.title}
          </h1>
        </div>
        {course.status === 'published' && (
          <Link to={`/admin/courses/${course.id}/revisions`}>
            <DashboardButton variant="outline">
              {t('admin.viewRevisions')}
            </DashboardButton>
          </Link>
        )}
      </div>

      {actionError && <Alert type="error" showIcon title={actionError} />}

      {/* Metadata */}
      <Card className="rounded-lg shadow-card border-hairline">
        <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
          <Descriptions.Item label={t('statuses.instructor')}>
            {instructor ? `${instructor.name} (${instructor.email})` : '—'}
          </Descriptions.Item>
          <Descriptions.Item label={t('instructor.colCategory')}>
            {course.category?.name ?? t('statuses.unavailable')}
          </Descriptions.Item>
          <Descriptions.Item label={t('instructor.colPrice')}>
            {formatEgpPrice(course.priceMinor)}
          </Descriptions.Item>
          <Descriptions.Item label={t('admin.levelLanguage')}>
            {levelDisplay} / {languageDisplay}
          </Descriptions.Item>
        </Descriptions>

        <div className="mt-md space-y-xs">
          <p className="text-[14px] font-semibold text-ink m-0">
            {t('instructor.shortDescription')}
          </p>
          <p className="text-[14px] text-ink-secondary m-0">
            {course.shortDescription || '—'}
          </p>
          <p className="text-[14px] font-semibold text-ink mt-sm mb-0">
            {t('instructor.fullDescription')}
          </p>
          <p className="text-[14px] text-ink-secondary whitespace-pre-line m-0">
            {course.description}
          </p>
        </div>
      </Card>

      {/* New Course Publication Review Decision */}
      {course.status === 'pending_review' && (
        <Card className="rounded-lg shadow-card border-hairline space-y-md">
          <h2 className="text-[18px] font-semibold text-ink m-0">
            {t('admin.publicationDecisionTitle')}
          </h2>
          <Input.TextArea
            rows={3}
            placeholder={t('admin.rejectReasonPlaceholderCourse')}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
          <Space wrap className="mt-sm">
            <DashboardButton
              variant="primary"
              loading={isReviewing}
              onClick={handleApprove}
            >
              {t('admin.approveAndPublish')}
            </DashboardButton>
            <DashboardButton
              variant="outline"
              loading={isReviewing}
              onClick={handleReject}
            >
              {t('admin.rejectSubmission')}
            </DashboardButton>
          </Space>
        </Card>
      )}

      {/* Course Administration (Archive & Legal/Security Block) */}
      <Card className="rounded-lg shadow-card border-hairline space-y-md">
        <div>
          <h2 className="text-[18px] font-semibold text-ink m-0">
            {t('admin.courseAdministrationTitle')}
          </h2>
          <p className="text-[13px] text-ink-muted m-0">
            {t('admin.courseAdministrationDesc')}
          </p>
        </div>
        <Input.TextArea
          rows={2}
          placeholder={t('admin.adminReasonPlaceholder')}
          value={adminActionReason}
          onChange={(e) => setAdminActionReason(e.target.value)}
        />
        <Space wrap className="mt-sm">
          {course.status !== 'archived' && (
            <DashboardButton
              variant="secondary"
              loading={isArchiving}
              onClick={handleArchive}
            >
              {t('admin.archiveCourse')}
            </DashboardButton>
          )}
          {course.accessStatus === 'blocked' ? (
            <DashboardButton
              variant="outline"
              loading={isChangingAccess}
              onClick={() => handleAccessPolicy('available')}
            >
              {t('admin.restoreAccess')}
            </DashboardButton>
          ) : (
            <DashboardButton
              variant="outline"
              loading={isChangingAccess}
              onClick={() => handleAccessPolicy('blocked')}
            >
              {t('admin.legalSecurityBlock')}
            </DashboardButton>
          )}
        </Space>
      </Card>

      {/* Curriculum preview */}
      <div className="space-y-sm">
        <h2 className="text-[18px] font-semibold text-ink m-0">
          {t('instructor.curriculum')}
        </h2>
        {sections.map((section) => (
          <CurriculumSection
            key={section.id}
            title={section.title}
            lessons={section.lessons.map((l) => ({
              id: l.id,
              title: `${l.title} (${t(`statuses.${l.videoStatus}`) || l.videoStatus})`,
              durationSeconds: l.durationSeconds,
              isPreview: l.isPreview,
              hasAttachment: l.attachments.length > 0,
              state: l.videoStatus === 'ready' ? 'completed' : 'future',
            }))}
          />
        ))}
      </div>

      {/* Review history */}
      {reviewEvents.length > 0 && (
        <Card className="rounded-lg shadow-card border-hairline">
          <h2 className="text-[18px] font-semibold text-ink mb-sm">
            {t('admin.reviewAuditTrail')}
          </h2>
          <ul className="space-y-xs ps-0 list-none m-0 text-[13px]">
            {reviewEvents.map((ev) => (
              <li
                key={ev.id}
                className="flex flex-wrap justify-between gap-xs py-xxs border-b border-hairline"
              >
                <span>
                  <strong>{ev.action}</strong> (
                  {ev.fromStatus
                    ? t(`statuses.${ev.fromStatus}`) || ev.fromStatus
                    : t('statuses.none')}{' '}
                  → {t(`statuses.${ev.toStatus}`) || ev.toStatus})
                  {ev.reason ? ` — ${ev.reason}` : ''}
                </span>
                <span className="text-ink-muted">
                  {new Date(ev.occurredAt).toLocaleString(
                    lang === 'ar' ? 'ar-EG' : undefined,
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
