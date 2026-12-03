import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { baseApi } from '@/app/baseApi';
import authReducer, { setCredentials } from '@/features/auth/authSlice';
import { DashboardThemeProvider } from '@/layouts/DashboardThemeProvider';
import ApplyInstructorPage from './ApplyInstructorPage';

afterEach(() => vi.restoreAllMocks());

it('shows Instructor Policy first, keeps checkbox disabled until scrolled to bottom, then opens the application form', async () => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    Response.json({ data: { application: null } }),
  );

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

  const user = userEvent.setup();
  const view = render(
    <Provider store={store}>
      <DashboardThemeProvider>
        <MemoryRouter initialEntries={['/instructor/apply']}>
          <Routes>
            <Route path="/instructor/apply" element={<ApplyInstructorPage />} />
          </Routes>
        </MemoryRouter>
      </DashboardThemeProvider>
    </Provider>,
  );

  try {
    expect(
      await screen.findByRole('heading', { name: /Instructor Policy & Revenue Agreement/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /Apply to Become an Instructor/i }),
    ).not.toBeInTheDocument();

    const checkbox = screen.getByRole('checkbox', {
      name: /I have read and agree to the Pathly Instructor Policy/i,
    });
    const continueBtn = screen.getByRole('button', { name: /Continue to Application/i });

    expect(checkbox).toBeDisabled();
    expect(continueBtn).toBeDisabled();

    const scrollBox = screen.getByTestId('instructor-policy-scroll');
    Object.defineProperty(scrollBox, 'clientHeight', { value: 300, configurable: true });
    Object.defineProperty(scrollBox, 'scrollHeight', { value: 800, configurable: true });
    Object.defineProperty(scrollBox, 'scrollTop', { value: 100, writable: true, configurable: true });

    // Scrolling partway should keep the checkbox disabled
    fireEvent.scroll(scrollBox);
    expect(checkbox).toBeDisabled();

    // Scrolling to the last line enables the checkbox
    scrollBox.scrollTop = 500;
    fireEvent.scroll(scrollBox);
    expect(checkbox).toBeEnabled();
    expect(continueBtn).toBeDisabled();

    await user.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(continueBtn).toBeEnabled();

    await user.click(continueBtn);
    expect(
      await screen.findByRole('heading', { name: /Apply to Become an Instructor/i }),
    ).toBeInTheDocument();
  } finally {
    view.unmount();
    store.dispatch(baseApi.util.resetApiState());
  }
});
