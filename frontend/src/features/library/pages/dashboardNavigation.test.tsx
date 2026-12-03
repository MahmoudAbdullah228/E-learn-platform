import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { baseApi } from '@/app/baseApi';
import authReducer, { setCredentials } from '@/features/auth/authSlice';
import AdminApplicationsPage from '@/features/adminApplications/pages/AdminApplicationsPage';
import AdminCoursesPage from '@/features/adminCourses/pages/AdminCoursesPage';
import AdminDashboardPage from '@/features/adminUsers/pages/AdminDashboardPage';
import InstructorCoursesPage from '@/features/instructorCourses/pages/InstructorCoursesPage';
import InstructorDashboardPage from '@/features/instructorCourses/pages/InstructorDashboardPage';
import MyCoursesPage from '@/features/library/pages/MyCoursesPage';
import StudentDashboardPage from '@/features/library/pages/StudentDashboardPage';
import { DashboardThemeProvider } from '@/layouts/DashboardThemeProvider';

afterEach(() => vi.restoreAllMocks());

function makeStore(role: 'instructor' | 'student' | 'admin') {
  const store = configureStore({
    reducer: { auth: authReducer, [baseApi.reducerPath]: baseApi.reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  });
  store.dispatch(
    setCredentials({
      accessToken: 'test-token',
      user: {
        id: `${role}-1`,
        name: `Test ${role}`,
        email: `${role}@example.test`,
        roles: [role],
        status: 'active',
        emailVerified: true,
      },
    }),
  );
  return store;
}

describe('Dashboard widget tab navigation', () => {
  it.each([
    { cardLabel: 'Draft Courses', expectedTab: 'Drafts', expectedStatus: 'draft' },
    { cardLabel: 'Pending Review', expectedTab: 'Pending Review', expectedStatus: 'pending_review' },
    { cardLabel: 'Published Courses', expectedTab: 'Published', expectedStatus: 'published' },
    { cardLabel: 'Needs Attention', expectedTab: 'Rejected', expectedStatus: 'rejected' },
  ])(
    'navigates from instructor $cardLabel widget to $expectedTab tab on Courses page',
    async ({ cardLabel, expectedTab, expectedStatus }) => {
      const requestedStatuses: string[] = [];
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = new URL((input as Request).url);
        if (url.pathname.endsWith('/instructor/courses')) {
          const status = url.searchParams.get('status') ?? 'draft';
          requestedStatuses.push(status);
          return Response.json({
            data: {
              courses: [],
              pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
            },
          });
        }
        if (url.pathname.endsWith('/analytics')) {
          return Response.json({ data: { analytics: null } });
        }
        return Response.json({ data: {} });
      });

      const store = makeStore('instructor');
      const user = userEvent.setup();
      const view = render(
        <Provider store={store}>
          <DashboardThemeProvider>
            <MemoryRouter initialEntries={['/instructor/dashboard']}>
              <Routes>
                <Route path="/instructor/dashboard" element={<InstructorDashboardPage />} />
                <Route path="/instructor/courses" element={<InstructorCoursesPage />} />
              </Routes>
            </MemoryRouter>
          </DashboardThemeProvider>
        </Provider>,
      );

      try {
        const cardLink = await screen.findByRole('link', { name: new RegExp(cardLabel, 'i') });
        expect(cardLink).toHaveAttribute('href', `/instructor/courses?status=${expectedStatus}`);

        await user.click(cardLink);
        expect(await screen.findByRole('heading', { name: 'My Courses' })).toBeInTheDocument();

        const selectedRadio = screen.getByRole('radio', { name: expectedTab });
        expect(selectedRadio).toBeChecked();
        expect(screen.queryByRole('radio', { name: 'Unavailable' })).not.toBeInTheDocument();
        expect(requestedStatuses).toContain(expectedStatus);
        expect(requestedStatuses).not.toContain('unavailable');
      } finally {
        view.unmount();
        store.dispatch(baseApi.util.resetApiState());
      }
    },
  );

  it.each([
    { cardLabel: 'Enrolled Courses', expectedTab: 'All Courses', expectedParam: 'all' },
    { cardLabel: 'In Progress', expectedTab: 'In Progress', expectedParam: 'in_progress' },
    { cardLabel: 'Completed', expectedTab: 'Completed', expectedParam: 'completed' },
  ])(
    'navigates from student $cardLabel widget to $expectedTab tab on My Courses page',
    async ({ cardLabel, expectedTab, expectedParam }) => {
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = new URL((input as Request).url);
        if (url.pathname.endsWith('/me/courses')) {
          return Response.json({
            data: {
              courses: [
                {
                  enrollment: { id: 'enr-1', courseId: 'c-1', status: 'active', lastLessonId: null },
                  available: true,
                  course: { id: 'c-1', title: 'Course In Progress', instructorName: 'Instructor A' },
                  progress: { percentage: 40, completedLessons: 2, totalLessons: 5, remainingDurationSeconds: 600 },
                },
                {
                  enrollment: { id: 'enr-2', courseId: 'c-2', status: 'active', lastLessonId: null },
                  available: true,
                  course: { id: 'c-2', title: 'Course Done', instructorName: 'Instructor B' },
                  progress: { percentage: 100, completedLessons: 4, totalLessons: 4, remainingDurationSeconds: 0 },
                },
              ],
            },
          });
        }
        if (url.pathname.endsWith('/users/me/streak')) {
          return Response.json({
            data: {
              streak: {
                studyDate: '2026-12-03',
                currentStreakDays: 3,
                longestStreakDays: 3,
                completedToday: true,
                streakAtRisk: false,
                dailyGoalMinutes: 30,
                todayCompletedLessons: 1,
                rewards: { freezesAvailable: 1, lastFrozenDate: null, earnedMilestones: [] },
              },
            },
          });
        }
        if (url.pathname.endsWith('/courses')) {
          return Response.json({ data: { courses: [] } });
        }
        return Response.json({ data: {} });
      });

      const store = makeStore('student');
      const user = userEvent.setup();
      const view = render(
        <Provider store={store}>
          <DashboardThemeProvider>
            <MemoryRouter initialEntries={['/app/dashboard']}>
              <Routes>
                <Route path="/app/dashboard" element={<StudentDashboardPage />} />
                <Route path="/app/my-courses" element={<MyCoursesPage />} />
              </Routes>
            </MemoryRouter>
          </DashboardThemeProvider>
        </Provider>,
      );

      try {
        const cardLink = await screen.findByRole('link', { name: new RegExp(cardLabel, 'i') });
        expect(cardLink).toHaveAttribute('href', `/app/my-courses?tab=${expectedParam}`);

        await user.click(cardLink);
        expect(await screen.findByRole('heading', { name: 'My Courses' })).toBeInTheDocument();

        const selectedRadio = screen.getByRole('radio', { name: expectedTab });
        expect(selectedRadio).toBeChecked();
      } finally {
        view.unmount();
        store.dispatch(baseApi.util.resetApiState());
      }
    },
  );

  it.each([
    {
      cardLabel: 'Pending Applications',
      expectedHref: '/admin/instructor-applications?status=pending',
      expectedHeading: 'Instructor Applications',
      expectedTab: 'Pending',
      expectedStatus: 'pending',
    },
    {
      cardLabel: 'Pending Course Reviews',
      expectedHref: '/admin/courses?status=pending_review',
      expectedHeading: 'Courses & Revisions',
      expectedTab: 'Pending Review',
      expectedStatus: 'pending_review',
    },
    {
      cardLabel: 'Published Courses',
      expectedHref: '/admin/courses?status=published',
      expectedHeading: 'Courses & Revisions',
      expectedTab: 'Published',
      expectedStatus: 'published',
    },
  ])(
    'navigates from admin $cardLabel widget to $expectedTab tab on $expectedHeading page',
    async ({ cardLabel, expectedHref, expectedHeading, expectedTab, expectedStatus }) => {
      const requestedStatuses: string[] = [];
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = new URL((input as Request).url);
        if (url.pathname.endsWith('/admin/dashboard')) {
          return Response.json({
            data: {
              users: {
                total: 20,
                active: 18,
                suspended: 2,
                students: 15,
                activeInstructors: 3,
                pendingApplications: 4,
              },
              courses: {
                total: 10,
                draft: 2,
                pendingReview: 3,
                published: 5,
                rejected: 0,
                archived: 0,
              },
              finance: {
                netSalesMinor: 0,
                platformCommissionNetMinor: 0,
                eligibleAvailableMinor: 0,
                activeHoldCount: 0,
              },
            },
          });
        }
        if (url.pathname.endsWith('/admin/instructor-applications')) {
          requestedStatuses.push(url.searchParams.get('status') ?? 'pending');
          return Response.json({
            data: {
              applications: [],
              pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
            },
          });
        }
        if (url.pathname.endsWith('/admin/courses')) {
          requestedStatuses.push(url.searchParams.get('status') ?? 'pending_review');
          return Response.json({
            data: {
              courses: [],
              pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
            },
          });
        }
        return Response.json({ data: {} });
      });

      const store = makeStore('admin');
      const user = userEvent.setup();
      const view = render(
        <Provider store={store}>
          <DashboardThemeProvider>
            <MemoryRouter initialEntries={['/admin/dashboard']}>
              <Routes>
                <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
                <Route path="/admin/instructor-applications" element={<AdminApplicationsPage />} />
                <Route path="/admin/courses" element={<AdminCoursesPage />} />
              </Routes>
            </MemoryRouter>
          </DashboardThemeProvider>
        </Provider>,
      );

      try {
        const cardLink = await screen.findByRole('link', { name: new RegExp(cardLabel, 'i') });
        expect(cardLink).toHaveAttribute('href', expectedHref);

        await user.click(cardLink);
        expect(await screen.findByRole('heading', { name: expectedHeading })).toBeInTheDocument();

        const selectedRadio = screen.getByRole('radio', { name: expectedTab });
        expect(selectedRadio).toBeChecked();
        expect(screen.queryByRole('radio', { name: 'Unavailable' })).not.toBeInTheDocument();
        expect(requestedStatuses).toContain(expectedStatus);
        expect(requestedStatuses).not.toContain('unavailable');
      } finally {
        view.unmount();
        store.dispatch(baseApi.util.resetApiState());
      }
    },
  );
});
