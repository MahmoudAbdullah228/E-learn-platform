import { configureStore } from '@reduxjs/toolkit';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { expect, it, vi } from 'vitest';
import { baseApi } from '@/app/baseApi';
import authReducer from '@/features/auth/authSlice';
import type { CourseAnalyticsDto } from '../instructorAnalyticsApi';
import { InstructorCourseAnalytics } from './InstructorCourseAnalytics';

it('paginates lessons locally and resets the page when switching courses', async () => {
  const analytics: CourseAnalyticsDto = {
    courseId: 'first', courseTitle: 'First course', asOf: '2026-11-30T12:00:00Z',
    policy: { activityDays: 30, transitionDays: 7, minimumTransitionLearners: 20, reviewBelowPercent: 70 },
    summary: { startedLearners: 40, activeLearners: 30, averageProgressPercent: 72.5 },
    lessons: Array.from({ length: 7 }, (_, index) => ({
      lessonId: `lesson-${index + 1}`, title: index === 0 ? 'Building the project' : `Lesson ${index + 1}`,
      sectionTitle: 'Practice', completedLearners: 10, completionPercent: 25,
      transition: index === 0 ? { eligibleLearners: 25, advancedLearners: 10, ratePercent: 40, reviewSuggested: true } : null,
    })),
  };
  let resolveSecond!: (response: Response) => void;
  const second = new Promise<Response>(resolve => { resolveSecond = resolve; });
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async input => {
    const { pathname } = new URL((input as Request).url);
    if (pathname.endsWith('/second/analytics')) return second;
    if (pathname.endsWith('/first/analytics')) return Response.json({ data: { analytics } });
    return Response.json({ data: { courses: [{ id: 'first', title: 'First course' },
      { id: 'second', title: 'Second course' }], pagination: { totalPages: 1 } } });
  });
  const store = configureStore({
    reducer: { auth: authReducer, [baseApi.reducerPath]: baseApi.reducer },
    middleware: getDefaultMiddleware => getDefaultMiddleware().concat(baseApi.middleware),
  });
  const user = userEvent.setup();
  const view = render(<Provider store={store}><InstructorCourseAnalytics /></Provider>);
  try {
    expect(await screen.findByText('Review this lesson')).toBeVisible();
    expect(screen.getByText('10 of 25 continued · 40%')).toBeVisible();
    expect(screen.getByRole('progressbar', { name: 'Building the project completion' })).toHaveValue(25);
    expect(screen.getByRole('status')).toHaveTextContent('Lessons 1–6 of 7');
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.queryByText('Lesson 7')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('status')).toHaveTextContent('Lesson 7 of 7');
    expect(screen.getByText('Lesson 7')).toBeVisible();
    expect(screen.queryByText('Building the project')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByText('72.5%')).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await user.click(screen.getByRole('button', { name: 'Previous' }));
    expect(screen.getByText('Building the project')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Course' }), 'second');
    expect(screen.queryByText('Lesson 7')).not.toBeInTheDocument();
    await act(async () => resolveSecond(Response.json({ data: { analytics: {
      ...analytics, courseId: 'second', courseTitle: 'Second course', summary: {
        startedLearners: 0, activeLearners: 0, averageProgressPercent: null,
      }, lessons: [],
    } } })));
    expect(await screen.findByText('This course has no lessons yet.')).toBeVisible();
    expect(screen.queryByRole('navigation', { name: 'Lesson pages' })).not.toBeInTheDocument();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Course' }), 'first');
    expect(await screen.findByText('Building the project')).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Lessons 1–6 of 7');
  } finally {
    view.unmount();
    store.dispatch(baseApi.util.resetApiState());
    fetchMock.mockRestore();
  }
});
