import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { baseApi } from '@/app/baseApi';
import { PublicToastProvider } from '@/components/public';
import authReducer, { setCredentials } from '@/features/auth/authSlice';
import type { UserDto } from '@/types/api';
import { CourseDetailsPage } from './CourseDetailsPage';

it.each(['international', 'egypt'] as const)('checks the coupon price and sends the selected %s payment market', async market => {
  const bodies: unknown[] = [];
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async input => {
    const request = input as Request;
    const url = new URL(request.url);
    if (url.pathname.endsWith('/enrollment')) return Response.json({ data: { enrolled: false } });
    if (url.pathname.endsWith('/checkout/payment-methods')) return Response.json({ data: { methods: [
      { market: 'egypt', provider: 'paymob', available: market === 'egypt' },
      { market: 'international', provider: 'stripe', available: true },
    ] } });
    if (url.pathname.endsWith('/wishlist/status')) return Response.json({ data: { savedCourseIds: [] } });
    if (url.pathname.endsWith('/checkout/coupon')) {
      bodies.push(await request.json());
      return Response.json({ data: { quote: { code: 'AHMED5', originalAmountMinor: 50000, discountMinor: 2500, amountMinor: 47500 } } });
    }
    if (url.pathname.endsWith('/checkout')) {
      bodies.push(await request.json());
      return Response.json({ error: { code: 'COUPON_PRICE_CHANGED', message: 'Apply the coupon again.' } }, { status: 409 });
    }
    return Response.json({ data: { course: { id: 'course-id', slug: 'course', title: 'Coupon Course',
      description: 'Practice purchasing a course.', priceMinor: 50000, sections: [], sectionCount: 0, lessonCount: 0,
      totalDurationSeconds: 0, unknownDurationCount: 0, learningOutcomes: [], requirements: [] } } });
  });
  const store = configureStore({
    reducer: { auth: authReducer, [baseApi.reducerPath]: baseApi.reducer },
    middleware: getDefaultMiddleware => getDefaultMiddleware().concat(baseApi.middleware),
  });
  store.dispatch(setCredentials({ accessToken: 'test-token', user: {
    id: 'student', name: 'Student', email: 'student@example.test', roles: ['student'], status: 'active', emailVerified: true,
  } }));
  const user = userEvent.setup();
  const view = render(<Provider store={store}><PublicToastProvider><MemoryRouter initialEntries={['/courses/course?coupon=ahmed5']}>
    <Routes><Route path="/courses/:slug" element={<CourseDetailsPage />} /></Routes>
  </MemoryRouter></PublicToastProvider></Provider>);
  try {
    expect(await screen.findByText(/You save EGP 25/)).toBeVisible();
    expect(screen.getByText('EGP 500').tagName).toBe('S');
    expect(screen.getByText('EGP 475')).toBeVisible();
    expect(screen.getByRole('link', { name: '14-day refund policy' })).toHaveAttribute('href', '/refund-policy');
    const egyptOption = await screen.findByRole('radio', { name: /Pay in Egypt/ });
    if (market === 'egypt') {
      expect(screen.getByRole('button', { name: 'Purchase Course' })).toBeDisabled();
      await user.click(egyptOption);
      await user.type(screen.getByLabelText('Egyptian mobile number'), '01001234567');
    } else {
      expect(egyptOption).toBeDisabled();
      expect(screen.getByRole('radio', { name: /Pay internationally/ })).toBeChecked();
    }
    await user.click(screen.getByRole('button', { name: 'Purchase Course' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Apply the coupon again.');
    expect(bodies).toEqual([{ code: 'AHMED5' }, { paymentMarket: market, couponCode: 'AHMED5', expectedAmountMinor: 47500,
      ...(market === 'egypt' ? { phoneNumber: '01001234567' } : {}) }]);
    expect(screen.getByText('EGP 500').tagName).not.toBe('S');
  } finally {
    view.unmount();
    store.dispatch(baseApi.util.resetApiState());
    fetchMock.mockRestore();
  }
});

it.each([
  { scenario: 'payment activates enrollment', restoreSession: false },
  { scenario: 'an enrolled student opens the course directly', restoreSession: true },
])('shows Continue Learning when $scenario', async ({ restoreSession }) => {
  let enrolled = restoreSession;
  const student: UserDto = {
    id: 'student', name: 'Student', email: 'student@example.test', roles: ['student'], status: 'active', emailVerified: true,
  };
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async input => {
    const path = new URL((input as Request).url).pathname;
    if (path.endsWith('/auth/refresh')) return Response.json({ data: { accessToken: 'test-token' } });
    if (path.endsWith('/users/me')) return Response.json({ data: { user: student } });
    if (path.endsWith('/enrollment')) return Response.json({ data: { enrolled } });
    if (path.endsWith('/checkout/payment-methods')) return Response.json({ data: { methods: [
      { market: 'international', provider: 'stripe', available: true },
    ] } });
    if (path.endsWith('/wishlist/status')) return Response.json({ data: { savedCourseIds: [] } });
    return Response.json({ data: { course: { id: 'course-id', slug: 'course', title: 'Paid Course',
      description: 'A paid course.', priceMinor: 50000, sections: [], sectionCount: 0, lessonCount: 0,
      totalDurationSeconds: 0, unknownDurationCount: 0, learningOutcomes: [], requirements: [] } } });
  });
  const store = configureStore({
    reducer: { auth: authReducer, [baseApi.reducerPath]: baseApi.reducer },
    middleware: getDefaultMiddleware => getDefaultMiddleware().concat(baseApi.middleware),
  });
  if (!restoreSession) store.dispatch(setCredentials({ accessToken: 'test-token', user: student }));
  const view = render(<Provider store={store}><PublicToastProvider><MemoryRouter initialEntries={['/courses/course']}>
    <Routes>
      <Route path="/courses/:slug" element={<CourseDetailsPage />} />
      <Route path="/app/my-courses/course-id" element={<h1>Course classroom</h1>} />
    </Routes>
  </MemoryRouter></PublicToastProvider></Provider>);
  try {
    if (!restoreSession) {
      expect(await screen.findByRole('button', { name: 'Purchase Course' })).toBeVisible();
      enrolled = true;
      store.dispatch(baseApi.util.invalidateTags(['Enrollment']));
    }
    const continueButton = await screen.findByRole('button', { name: 'Continue Learning' });
    expect(screen.queryByRole('button', { name: 'Purchase Course' })).not.toBeInTheDocument();
    expect(screen.queryByText('EGP 500')).not.toBeInTheDocument();
    await userEvent.click(continueButton);
    expect(await screen.findByRole('heading', { name: 'Course classroom' })).toBeVisible();
    expect(fetchMock.mock.calls.some(([input]) => new URL((input as Request).url).pathname.endsWith('/checkout'))).toBe(false);
  } finally {
    view.unmount();
    store.dispatch(baseApi.util.resetApiState());
    fetchMock.mockRestore();
  }
});
