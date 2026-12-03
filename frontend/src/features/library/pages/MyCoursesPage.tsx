import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  DashboardEmptyState,
  DashboardErrorState,
  DashboardSkeleton,
  SegmentedFilter,
  StudentCourseCard,
} from '@/components/dashboard';
import { useListMyCoursesQuery } from '@/features/library/libraryApi';
import { useTranslation } from '@/i18n';
import { parseApiError } from '@/lib/apiError';

type LibrarySegment = 'all' | 'in_progress' | 'completed' | 'revoked';

const VALID_SEGMENTS: LibrarySegment[] = ['all', 'in_progress', 'completed', 'revoked'];

export default function MyCoursesPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const segment: LibrarySegment = VALID_SEGMENTS.includes(rawTab as LibrarySegment)
    ? (rawTab as LibrarySegment)
    : 'all';

  const setSegment = (nextSegment: LibrarySegment) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', nextSegment);
      return next;
    });
  };

  const { data, isLoading, isError, error, refetch } = useListMyCoursesQuery({
    status: 'all',
    page: 1,
    limit: 50,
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

  const entries = data?.data?.courses ?? [];

  const filtered = entries.filter((entry) => {
    const pct = entry.progress?.percentage ?? 0;
    if (segment === 'revoked') {
      return entry.enrollment.status === 'revoked' || !entry.available;
    }
    if (segment === 'completed') {
      return entry.available && pct >= 100;
    }
    if (segment === 'in_progress') {
      return entry.available && pct < 100;
    }
    return true;
  });

  return (
    <div className="space-y-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div>
          <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-primary">
            {t('student.learningLibraryEyebrow')}
          </span>
          <h1 className="text-[24px] font-bold text-ink mt-xxs">{t('nav.myCourses')}</h1>
        </div>

        <SegmentedFilter<LibrarySegment>
          value={segment}
          onChange={setSegment}
          options={[
            { label: t('student.segmentAll'), value: 'all' },
            { label: t('student.segmentInProgress'), value: 'in_progress' },
            { label: t('student.segmentCompleted'), value: 'completed' },
            { label: t('student.segmentRevoked'), value: 'revoked' },
          ]}
        />
      </div>

      {filtered.length === 0 ? (
        <DashboardEmptyState
          title={t('student.noCoursesInView')}
          description={
            segment === 'all'
              ? t('student.noEnrolledYet')
              : t('student.noMatchingFilter')
          }
          actionLabel={segment === 'all' ? t('nav.exploreCourses') : t('student.showAllCourses')}
          onAction={() =>
            segment === 'all' ? navigate('/courses') : setSegment('all')
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-md">
          {filtered.map((entry) => {
            const title = entry.course?.title ?? t('student.courseUnavailable');
            return (
              <StudentCourseCard
                key={entry.enrollment.id}
                title={title}
                instructorName={
                  entry.enrollment.revocationReason === 'refund'
                    ? t('student.refundedEnrollment')
                    : entry.course?.instructorName ?? t('student.enrolledCourseFallback')
                }
                coverUrl={entry.course?.coverUrl}
                progressPercent={entry.progress?.percentage ?? 0}
                completedLessons={entry.progress?.completedLessons ?? 0}
                totalLessons={entry.progress?.totalLessons ?? 0}
                unavailable={!entry.available || !entry.course}
                onAction={() => {
                  if (entry.course) {
                    navigate(`/app/my-courses/${entry.course.id}`);
                  }
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
