import { configureStore } from '@reduxjs/toolkit';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { afterEach, expect, it, vi } from 'vitest';
import { baseApi } from '@/app/baseApi';
import authReducer from '@/features/auth/authSlice';
import { EstimatedFinish } from './EstimatedFinish';
import { LearningStreakCard } from './LearningStreakCard';
import { StreakBadges } from './StreakBadges';
import { useLearningStreak } from './learningStreakApi';
import type { DailyStudyGoal } from './learningStreakApi';

afterEach(() => vi.restoreAllMocks());

it('updates the finish estimate after a successful goal change and keeps it on failure', async () => {
  let savedGoal: DailyStudyGoal = 30;
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const request = input as Request;
    expect(new URL(request.url).pathname).toMatch(/\/users\/me\/streak$/);
    if (request.method === 'PATCH') {
      const { dailyGoalMinutes } = await request.json();
      if (dailyGoalMinutes === 15) return Response.json({ error: { message: 'Unavailable' } }, { status: 503 });
      savedGoal = dailyGoalMinutes;
    }
    return Response.json({ data: { streak: {
      studyDate: '2026-11-30', currentStreakDays: 3, longestStreakDays: 6, completedToday: true,
      streakAtRisk: false, dailyGoalMinutes: savedGoal, todayCompletedLessons: 1,
      rewards: { freezesAvailable: 1, lastFrozenDate: '2026-11-28', earnedMilestones: [{ days: 3, earnedOn: null }] },
    } } });
  });
  const store = configureStore({
    reducer: { auth: authReducer, [baseApi.reducerPath]: baseApi.reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  });

  function StudyPanel() {
    const { data } = useLearningStreak();
    const streak = data?.data.streak;
    return streak && <>
      <LearningStreakCard streak={streak} />
      <EstimatedFinish streak={streak} remainingSeconds={3600} />
      <StreakBadges />
    </>;
  }

  const user = userEvent.setup();
  const view = render(<Provider store={store}><StudyPanel /></Provider>);
  try {
    await screen.findByText('1 lesson completed today');
    expect(screen.getByText('1 of 2 available')).toBeInTheDocument();
    expect(screen.getByText('Nov 28, 2026')).toBeInTheDocument();
    expect(screen.getByText('Getting Started')).toBeInTheDocument();
    expect(screen.getByText('1 / 4 earned')).toBeInTheDocument();
    expect(screen.getByText('3-day streak · Earned')).toBeInTheDocument();
    expect(screen.getByText('7-day streak · Locked')).toBeInTheDocument();
    expect(document.querySelectorAll('section[aria-labelledby="streak-badges-heading"] svg[viewBox="0 0 64 64"]')).toHaveLength(4);
    expect(screen.getByText('Dec 1, 2026')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '60 min' }));
    expect(await screen.findByText('Today')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: '60 min' })).toHaveAttribute('aria-disabled', 'false'));
    await user.click(screen.getByRole('button', { name: '15 min' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t save your goal');
    expect(screen.getByRole('button', { name: '60 min' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Today')).toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([input]) => (input as Request).method === 'PATCH')).toHaveLength(2);
  } finally {
    view.unmount();
    store.dispatch(baseApi.util.resetApiState());
  }
});
