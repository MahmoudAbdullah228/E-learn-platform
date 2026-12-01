import { skipToken } from '@reduxjs/toolkit/query';
import { baseApi } from '@/app/baseApi';
import { useAppSelector } from '@/app/hooks';
import type { CatalogCourseSummary } from '@/features/catalog/catalogApi';
import type { ApiSuccessEnvelope, PaginationDto } from '@/types/api';

export interface SavedCourseItem {
  courseId: string;
  savedAt: string;
  course: CatalogCourseSummary | null;
}

const wishlistPath = '/users/me/wishlist';
const wishlistTag = (accountId: string) => ({ type: 'Wishlist' as const, id: accountId });

export const wishlistApi = baseApi.injectEndpoints({
  endpoints: builder => ({
    listSavedCourses: builder.query<ApiSuccessEnvelope<{ items: SavedCourseItem[]; pagination: PaginationDto }>, { accountId: string; page: number }>({
      query: ({ page }) => ({ url: wishlistPath, params: { page, limit: 12 } }),
      providesTags: (_result, _error, { accountId }) => [wishlistTag(accountId)],
    }),
    getSavedCourseStatus: builder.query<ApiSuccessEnvelope<{ savedCourseIds: string[] }>, { accountId: string; courseIds: string[] }>({
      query: ({ courseIds }) => ({ url: `${wishlistPath}/status`, params: { courseIds: courseIds.join(',') } }),
      providesTags: (_result, _error, { accountId }) => [wishlistTag(accountId)],
    }),
    setCourseSaved: builder.mutation<ApiSuccessEnvelope<{ courseId: string; saved: boolean }>, { accountId: string; courseId: string; saved: boolean }>({
      query: ({ courseId, saved }) => ({ url: `${wishlistPath}/${encodeURIComponent(courseId)}`, method: saved ? 'PUT' : 'DELETE' }),
      async onQueryStarted({ accountId, courseId }, { dispatch, getState, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          for (const args of wishlistApi.util.selectCachedArgsForQuery(getState(), 'getSavedCourseStatus')) {
            if (args.accountId !== accountId || !args.courseIds.includes(courseId)) continue;
            dispatch(wishlistApi.util.updateQueryData('getSavedCourseStatus', args, cached => {
              const ids = cached.data.savedCourseIds.filter(id => id !== courseId);
              cached.data.savedCourseIds = data.data.saved ? [...ids, courseId] : ids;
            }));
          }
        } catch {
          // The button restores its server-backed state and reports the error.
        }
      },
      invalidatesTags: (result, _error, { accountId }) => result ? [wishlistTag(accountId)] : [],
    }),
  }),
});

export const { useListSavedCoursesQuery, useSetCourseSavedMutation } = wishlistApi;

export function useCourseSaveStatuses(courses: { id: string }[]) {
  const student = useAppSelector(state => state.auth.user);
  const courseIds = courses.map(course => course.id).sort();
  const status = wishlistApi.useGetSavedCourseStatusQuery(student?.roles.includes('student') && courseIds.length
    ? { accountId: student.id, courseIds } : skipToken, { refetchOnMountOrArgChange: true });
  return {
    saved: new Set(status.currentData?.data.savedCourseIds),
    loading: !status.currentData && status.isFetching,
  };
}
