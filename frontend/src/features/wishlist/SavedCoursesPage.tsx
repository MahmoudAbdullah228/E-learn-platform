import { skipToken } from '@reduxjs/toolkit/query';
import { BookOutlined } from '@ant-design/icons';
import { Card } from 'antd';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppSelector } from '@/app/hooks';
import { DashboardButton, DashboardEmptyState, DashboardErrorState, DashboardSkeleton, useDashboardNotify } from '@/components/dashboard';
import { parseApiError } from '@/lib/apiError';
import { cn } from '@/lib/cn';
import { formatEgpPrice } from '@/lib/formatters';
import { CourseSaveButton } from './CourseSaveButton';
import { useListSavedCoursesQuery } from './wishlistApi';

export default function SavedCoursesPage() {
  const [page, setPage] = useState(1);
  const accountId = useAppSelector(state => state.auth.user?.id);
  const navigate = useNavigate();
  const { message } = useDashboardNotify();
  const query = useListSavedCoursesQuery(accountId ? { accountId, page } : skipToken, { refetchOnMountOrArgChange: true });
  const data = query.currentData?.data;

  return (
    <section className="space-y-lg" aria-labelledby="saved-courses-title">
      <h1 id="saved-courses-title" className="text-2xl font-bold text-ink">Saved Courses</h1>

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
                    {course?.title ?? 'Course unavailable'}
                  </h2>
                  {course ? (
                    <>
                      <p className="mt-1 truncate text-xs text-ink-nav">By {course.instructor?.name ?? 'Pathly Instructor'}</p>
                      <div className="mt-2 flex min-w-0 items-baseline justify-between gap-2 border-t border-hairline pt-2 text-xs">
                        <span className="truncate text-ink-nav" title={course.category?.name}>{course.category?.name}</span>
                        <span className="shrink-0 font-bold text-primary">{formatEgpPrice(course.priceMinor)}</span>
                      </div>
                    </>
                  ) : <p className="mt-1 text-xs text-ink-nav">This course is out of the catalog.</p>}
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
                  <CourseSaveButton courseId={courseId} title={course?.title ?? 'unavailable course'} saved tone="dashboard"
                    className="absolute right-5 top-5" onError={text => void message.error(text)} onChange={saved => {
                      if (!saved && page > 1 && data.items.length === 1) setPage(page - 1);
                    }} />
                </Card>
              </li>
            );
          })}
        </ul>
      ) : (
        <DashboardEmptyState title={page === 1 ? 'No saved courses yet' : 'No courses on this page'}
          description={page === 1 ? 'Tap the heart on any course to save it here.' : 'Go back to see your other saved courses.'}
          actionLabel={page === 1 ? 'Browse Courses' : 'Previous Page'}
          onAction={() => page === 1 ? navigate('/courses') : setPage(page - 1)} />
      )}

      {data && data.pagination.totalPages > 1 && (
        <nav aria-label="Saved course pages" className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="text-sm text-ink-nav">Page {page} of {data.pagination.totalPages}</p>
          <div className="flex gap-2">
            <DashboardButton variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</DashboardButton>
            <DashboardButton variant="outline" disabled={page >= data.pagination.totalPages} onClick={() => setPage(page + 1)}>Next</DashboardButton>
          </div>
        </nav>
      )}
    </section>
  );
}
