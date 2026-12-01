import { baseApi } from '@/app/baseApi';
import type { ApiSuccessEnvelope } from '@/types/api';

export interface LessonAnalyticsDto {
  lessonId: string;
  title: string;
  sectionTitle: string;
  completedLearners: number;
  completionPercent: number | null;
  transition: {
    eligibleLearners: number;
    advancedLearners: number;
    ratePercent: number | null;
    reviewSuggested: boolean;
  } | null;
}

export interface CourseAnalyticsDto {
  courseId: string;
  courseTitle: string;
  asOf: string;
  policy: { activityDays: number; transitionDays: number; minimumTransitionLearners: number; reviewBelowPercent: number };
  summary: { startedLearners: number; activeLearners: number; averageProgressPercent: number | null };
  lessons: LessonAnalyticsDto[];
}

const courseAnalyticsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getInstructorCourseAnalytics: builder.query<ApiSuccessEnvelope<{ analytics: CourseAnalyticsDto }>, string>({
      query: (courseId) => `/instructor/courses/${encodeURIComponent(courseId)}/analytics`,
      providesTags: (_response, _error, courseId) => [{ type: 'Course', id: courseId }],
    }),
  }),
});

export const { useGetInstructorCourseAnalyticsQuery } = courseAnalyticsApi;
