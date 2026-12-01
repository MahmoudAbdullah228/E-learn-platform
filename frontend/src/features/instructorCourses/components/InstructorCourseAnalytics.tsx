import { skipToken } from '@reduxjs/toolkit/query';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { DashboardErrorState, DashboardSkeleton } from '@/components/dashboard';
import { parseApiError } from '@/lib/apiError';
import { useGetInstructorCourseAnalyticsQuery } from '../instructorAnalyticsApi';
import { useListInstructorCoursesQuery } from '../instructorCoursesApi';
import { CourseAnalyticsReport } from './CourseAnalyticsReport';

export function InstructorCourseAnalytics() {
  const [page, setPage] = useState(1);
  const [courseId, setCourseId] = useState('');
  const coursesQuery = useListInstructorCoursesQuery({ status: 'published', page, limit: 20 });
  const courses = coursesQuery.currentData?.data.courses ?? [];
  const totalPages = coursesQuery.data?.data.pagination.totalPages ?? 0;
  const selectedCourse = courses.find(course => course.id === courseId) ?? courses[0];
  const report = useGetInstructorCourseAnalyticsQuery(selectedCourse?.id ?? skipToken, {
    refetchOnMountOrArgChange: true,
  });
  const analytics = report.currentData?.data.analytics;

  return (
    <section aria-labelledby="course-analytics-heading" className="overflow-hidden rounded-xxl border border-teal-100 bg-white shadow-card">
      <header className="flex flex-col gap-4 border-b border-teal-100 bg-linear-to-br from-teal-50 to-white p-4 sm:p-6 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h2 id="course-analytics-heading" className="text-xl font-bold text-ink">Course analytics</h2>
          <p className="mt-1 text-sm text-ink-nav">See where lesson completion falls across your published courses.</p>
        </div>
        {courses.length > 0 && (
          <div className="flex min-w-0 flex-wrap items-end gap-2 xl:w-[360px]">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-bold text-ink-nav">
              Course
              <select value={selectedCourse?.id ?? ''} onChange={e => setCourseId(e.target.value)}
                className="h-11 w-full truncate rounded-lg border border-border bg-white px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-teal-700">
                {courses.map(course => <option key={course.id} value={course.id}>{course.title}</option>)}
              </select>
            </label>
            <button type="button" aria-label="Refresh analytics" title="Refresh analytics"
              disabled={report.isFetching} onClick={() => void report.refetch()}
              className="grid size-11 shrink-0 place-items-center rounded-lg border border-border bg-white text-teal-800 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-teal-700 disabled:opacity-50">
              <RefreshCw aria-hidden="true" className="size-4" />
            </button>
          </div>
        )}
      </header>

      {(totalPages > 1 || page > 1) && (
        <nav aria-label="Published course pages" className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-2 text-sm text-ink-nav sm:px-6">
          <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="min-h-11 font-semibold text-teal-800 disabled:text-ink-muted">Previous</button>
          <span>Course page {page}{page <= totalPages && ` of ${totalPages}`}</span>
          <button type="button" disabled={page >= totalPages || coursesQuery.isFetching} onClick={() => setPage(page + 1)} className="min-h-11 font-semibold text-teal-800 disabled:text-ink-muted">Next</button>
        </nav>
      )}

      <div aria-busy={coursesQuery.isFetching || report.isFetching}>
        {coursesQuery.isError || report.isError ? (
          <div className="p-4 sm:p-6">
            <DashboardErrorState message={parseApiError(coursesQuery.error ?? report.error).message}
              onRetry={() => void (coursesQuery.isError ? coursesQuery.refetch() : report.refetch())} />
          </div>
        ) : analytics ? <CourseAnalyticsReport key={analytics.courseId} analytics={analytics} /> : coursesQuery.isFetching || report.isFetching ? (
          <div className="p-4 sm:p-6"><DashboardSkeleton rows={3} /></div>
        ) : (
          <p className="p-4 text-sm text-ink-nav sm:p-6">
            {page > 1 ? 'There are no published courses on this page.' : 'Publish a course to see its learning analytics.'}
          </p>
        )}
      </div>
    </section>
  );
}
