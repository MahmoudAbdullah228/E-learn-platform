import { baseApi } from '@/app/baseApi';
import { browserTimezone } from '@/lib/browserTimezone';
import type { ApiSuccessEnvelope } from '@/types/api';

export const dailyStudyGoals = [15, 30, 45, 60] as const;
export type DailyStudyGoal = (typeof dailyStudyGoals)[number];
export type StreakMilestone = 3 | 7 | 14 | 30;

export interface LearningStreakDto {
  studyDate: string;
  timezone: string;
  currentStreakDays: number;
  longestStreakDays: number;
  completedToday: boolean;
  streakAtRisk: boolean;
  dailyGoalMinutes: DailyStudyGoal;
  todayCompletedLessons: number;
  rewards: {
    freezesAvailable: number;
    lastFrozenDate: string | null;
    earnedMilestones: { days: StreakMilestone; earnedOn: string | null }[];
  };
}

type LearningStreakResponse = ApiSuccessEnvelope<{ streak: LearningStreakDto }>;
const streakPath = '/users/me/streak';

const learningStreakApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getLearningStreak: builder.query<LearningStreakResponse, void>({
      query: () => ({ url: streakPath, params: { timezone: browserTimezone() } }),
      providesTags: ['LearningStreak'],
    }),
    updateDailyStudyGoal: builder.mutation<LearningStreakResponse, DailyStudyGoal>({
      query: (dailyGoalMinutes) => ({
        url: streakPath,
        method: 'PATCH',
        params: { timezone: browserTimezone() },
        body: { dailyGoalMinutes },
      }),
      async onQueryStarted(_minutes, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(learningStreakApi.util.updateQueryData('getLearningStreak', undefined, (cached) => {
            cached.data.streak.dailyGoalMinutes = data.data.streak.dailyGoalMinutes;
          }));
        } catch {
          // The mutation state reports the error without changing the saved goal.
        }
      },
      invalidatesTags: (result) => (result ? ['LearningStreak'] : []),
    }),
  }),
});

export const { useUpdateDailyStudyGoalMutation } = learningStreakApi;

export function useLearningStreak() {
  return learningStreakApi.useGetLearningStreakQuery(undefined, {
    pollingInterval: 60_000,
    refetchOnMountOrArgChange: true,
  });
}
