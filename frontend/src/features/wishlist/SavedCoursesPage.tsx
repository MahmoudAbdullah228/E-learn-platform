import { skipToken } from '@reduxjs/toolkit/query';
import { BookOutlined } from '@ant-design/icons';
import { Card } from 'antd';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppSelector } from '@/app/hooks';
import { DashboardButton, DashboardEmptyState, DashboardErrorState, DashboardSkeleton, useDashboardNotify } from '@/components/dashboard';
import { useTranslation } from '@/i18n';
import { parseApiError } from '@/lib/apiError';
import { cn } from '@/lib/cn';
import { formatEgpPrice } from '@/lib/formatters';
import { CourseSaveButton } from './CourseSaveButton';
import { useListSavedCoursesQuery } from './wishlistApi';

export default function SavedCoursesPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const accountId = useAppSelector(state => state.auth.user?.id);
  const navigate = useNavigate();
  const { message } = useDashboardNotify();
  const query = useListSavedCoursesQuery(accountId ? { accountId, page } : skipToken, { refetchOnMountOrArgChange: true });
  const data = query.currentData?.data;

  return (
    <section className="space-y-lg" aria-labelledby="saved-courses-title">
      <h1 id="saved-courses-title" className="text-2xl font-bold text-ink">{t('student.savedCoursesTitle')}</h1>

      {query.isError ? (
        <DashboardErrorState message={parseApiError(query.error).message} onRetry={() => void query.refetch()} />
      ) : !data && query.isFetching ? <DashboardSkeleton rows={3} /> : data?.items.length ? (
        <ul className="grid gap-md sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {data.items.map(({ course, courseId }) => {
            const content = (
              <>
                <div className={cn('grid h-24 place-items-center overflow-hidden rounded-md sm:h-28',
                  course ? 'bg-primary-tint text-primary' : 'bg-surface-muted text-ink-nav')}>
                  {course?.coverUrl ? <img src={course.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                    : <BookOutlined aria-hidden="true" className="text-xl" />}
                </div>
                <div className="mt-3 min-w-0">
                  <h2 className="line-clamp-2 text-sm font-semibold leading-snug text-ink group-hover:text-primary">
                    {course?.title ?? t('student.courseUnavailable')}
                  </h2>
                  {course ? (
                    <>
                      <p className="mt-1 truncate text-xs text-ink-nav">{t('common.byInstructor', { name: course.instructor?.name ?? t('common.pathlyInstructor') })}</p>
                      <div className="mt-2 flex min-w-0 items-baseline justify-between gap-2 border-t border-hairline pt-2 text-xs">
                        <span className="truncate text-ink-nav" title={course.category?.name}>{course.category?.name}</span>
                        <span className="shrink-0 font-bold text-primary">{formatEgpPrice(course.priceMinor)}</span>
                      </div>
                    </>
                  ) : <p className="mt-1 text-xs text-ink-nav">{t('student.outOfCatalog')}</p>}
                </div>
              </>
            );
            return (
              <li key={courseId} className="min-w-0">
                <Card className="relative h-full rounded-lg border-hairline bg-surface shadow-card" styles={{ body: { padding: 12 } }}>
                  {course ? (
                    <Link to={`/courses/${course.slug}`} title={course.title}
                      className="group block rounded-md focus-visible:outline-2 focus-visible:outline-primary">
                      {content}
                    </Link>
                  ) : content}
                  <CourseSaveButton courseId={courseId} title={course?.title ?? t('student.courseUnavailable')} saved tone="dashboard"
                    className="absolute right-5 top-5" onError={text => void message.error(text)} onChange={saved => {
                      if (!saved && page > 1 && data.items.length === 1) setPage(page - 1);
                    }} />
                </Card>
              </li>
            );
          })}
        </ul>
      ) : (
        <DashboardEmptyState title={page === 1 ? t('student.noSavedYet') : t('student.noSavedOnPage')}
          description={page === 1 ? t('student.noSavedYetDesc') : t('student.noSavedOnPageDesc')}
          actionLabel={page === 1 ? t('public.browseCourses') : t('common.previousPage')}
          onAction={() => page === 1 ? navigate('/courses') : setPage(page - 1)} />
      )}

      {data && data.pagination.totalPages > 1 && (
        <nav aria-label={t('student.savedPagesAria')} className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="text-sm text-ink-nav">{t('common.pageOf', { page, total: data.pagination.totalPages })}</p>
          <div className="flex gap-2">
            <DashboardButton variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>{t('common.previous')}</DashboardButton>
            <DashboardButton variant="outline" disabled={page >= data.pagination.totalPages} onClick={() => setPage(page + 1)}>{t('common.next')}</DashboardButton>
          </div>
        </nav>
      )}
    </section>
  );
}
