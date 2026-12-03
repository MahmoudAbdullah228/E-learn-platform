import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { baseApi } from '@/app/baseApi';
import authReducer, { setCredentials } from '@/features/auth/authSlice';
import { DashboardThemeProvider } from '@/layouts/DashboardThemeProvider';
import ProfilePage from './ProfilePage';

afterEach(() => vi.restoreAllMocks());

it('does not show Verified or Unverified email badges on the profile page', async () => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = new URL((input as Request).url);
    if (url.pathname.endsWith('/users/me/streak')) {
      return Response.json({
        data: {
          streak: {
            studyDate: '2026-12-03',
            currentStreakDays: 0,
            longestStreakDays: 0,
            completedToday: false,
            streakAtRisk: false,
            dailyGoalMinutes: 30,
            todayCompletedLessons: 0,
            rewards: { freezesAvailable: 0, lastFrozenDate: null, earnedMilestones: [] },
          },
        },
      });
    }
    return Response.json({
      data: {
        user: {
          id: 'student-1',
          name: 'Student One',
          email: 'student@example.test',
          roles: ['student'],
          status: 'active',
          emailVerified: false,
          avatarUrl: null,
          avatarAssetId: null,
        },
      },
    });
  });

  const store = configureStore({
    reducer: { auth: authReducer, [baseApi.reducerPath]: baseApi.reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  });
  store.dispatch(
    setCredentials({
      accessToken: 'test-token',
      user: {
        id: 'student-1',
        name: 'Student One',
        email: 'student@example.test',
        roles: ['student'],
        status: 'active',
        emailVerified: false,
      },
    }),
  );

  const view = render(
    <Provider store={store}>
      <DashboardThemeProvider>
        <MemoryRouter>
          <ProfilePage />
        </MemoryRouter>
      </DashboardThemeProvider>
    </Provider>,
  );

  try {
    expect(await screen.findByRole('heading', { name: 'My Profile' })).toBeInTheDocument();
    expect(screen.getByText('Student')).toBeInTheDocument();
    expect(screen.queryByText('Unverified')).not.toBeInTheDocument();
    expect(screen.queryByText('Verified')).not.toBeInTheDocument();
  } finally {
    view.unmount();
    store.dispatch(baseApi.util.resetApiState());
  }
});
