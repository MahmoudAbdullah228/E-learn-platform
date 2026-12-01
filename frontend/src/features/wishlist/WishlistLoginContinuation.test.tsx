import { configureStore } from '@reduxjs/toolkit';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { baseApi } from '@/app/baseApi';
import { CourseCard } from '@/components/public/CourseCard';
import authReducer, { clearAuth, setCredentials } from '@/features/auth/authSlice';
import { LandingPage } from '@/features/catalog/pages/LandingPage';
import { CourseDetailsPage } from '@/features/courseDetails/pages/CourseDetailsPage';
import { RedirectIfAuthenticated } from '@/routes/guards';
import type { UserDto } from '@/types/api';
import { CourseSaveButton } from './CourseSaveButton';
import { WishlistLoginContinuation } from './WishlistLoginContinuation';
import { useCourseSaveStatuses } from './wishlistApi';

const course = { id: 'abcdef0123456789abcdef01', title: 'Design Fundamentals' };
const student: UserDto = { id: 'student', name: 'Student', email: 'student@example.test', roles: ['student'],
  status: 'active', emailVerified: true };

function Catalog() {
  const status = useCourseSaveStatuses([course]);
  return <CourseCard slug="design" title={course.title} instructorName="Nour" priceMinor={50000}
    saveAction={<CourseSaveButton courseId={course.id} title={course.title} saved={status.saved.has(course.id)} loading={status.loading} />} />;
}

function CurrentLocation() {
  const { pathname, search } = useLocation();
  return <output aria-label="Current location">{pathname}{search}</output>;
}

it.each(['/', '/courses?q=design&page=2', '/courses/design?source=catalog'])('saves once after login and returns to %s', async initialPath => {
  let saved = false;
  const writes: string[] = [];
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async input => {
    const req = input as Request;
    const url = new URL(req.url);
    if (url.pathname.endsWith('/categories')) return Response.json({ data: { categories: [] } });
    if (url.pathname.endsWith('/courses')) return Response.json({ data: {
      courses: [{ ...course, slug: 'design', priceMinor: 50000 }],
    } });
    if (!url.pathname.includes('/wishlist')) {
      return Response.json({ data: { course: { ...course, slug: 'design', description: 'Design practice', priceMinor: 50000,
        sections: [], sectionCount: 0, lessonCount: 0, totalDurationSeconds: 0, unknownDurationCount: 0,
        learningOutcomes: [], requirements: [] } } });
    }
    expect(req.headers.get('Authorization')).toBe('Bearer student-token');
    if (req.method === 'GET') {
      expect(new URL(req.url).searchParams.get('courseIds')).toBe(course.id);
      return Response.json({ data: { savedCourseIds: saved ? [course.id] : [] } });
    }
    expect(new URL(req.url).pathname).toMatch(new RegExp(`/wishlist/${course.id}$`));
    writes.push(req.method);
    saved = req.method === 'PUT';
    return Response.json({ data: { courseId: course.id, saved } });
  });
  const store = configureStore({
    reducer: { auth: authReducer, [baseApi.reducerPath]: baseApi.reducer },
    middleware: getDefaultMiddleware => getDefaultMiddleware().concat(baseApi.middleware),
  });
  if (initialPath === '/') {
    store.dispatch(setCredentials({ accessToken: 'admin-token', user: { ...student, id: 'admin', roles: ['admin'] } }));
  }
  const user = userEvent.setup();
  const view = render(<Provider store={store}><MemoryRouter initialEntries={[initialPath]}>
    <WishlistLoginContinuation />
    <CurrentLocation />
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/courses" element={<Catalog />} />
      <Route path="/courses/:slug" element={<CourseDetailsPage />} />
      <Route element={<RedirectIfAuthenticated />}>
        <Route path="/login" element={<button type="button" onClick={() => store.dispatch(setCredentials({
          accessToken: 'student-token', user: student,
        }))}>Complete sign-in</button>} />
      </Route>
    </Routes>
  </MemoryRouter></Provider>);
  try {
    const heart = await screen.findByRole('button', { name: `Save ${course.title}` });
    expect(heart.closest('a')).toBeNull();
    if (initialPath === '/') {
      expect(heart).toBeVisible();
      expect(heart).toBeDisabled();
      act(() => { store.dispatch(clearAuth()); });
      expect(heart).toBeEnabled();
    }
    await user.click(heart);
    expect(writes).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Complete sign-in' }));
    const remove = await screen.findByRole('button', { name: `Remove ${course.title} from saved courses` });
    expect(remove).toHaveAttribute('aria-pressed', 'true');
    expect(writes).toEqual(['PUT']);
    await user.click(remove);
    await waitFor(() => expect(writes).toEqual(['PUT', 'DELETE']));
    expect(await screen.findByRole('button', { name: `Save ${course.title}` })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByLabelText('Current location')).toHaveTextContent(initialPath);
  } finally {
    view.unmount();
    store.dispatch(baseApi.util.resetApiState());
    sessionStorage.removeItem('pathly:wishlist-intent');
    fetchMock.mockRestore();
  }
});
