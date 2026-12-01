import { configureStore } from '@reduxjs/toolkit';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { baseApi } from '@/app/baseApi';
import { PublicToastProvider } from '@/components/public';
import authReducer from '@/features/auth/authSlice';
import { LoginPage } from './LoginPage';

const student = { id: 'student', name: 'Student', email: 'student@example.test', roles: ['student'] };

it.each(['code', 'password'])('uses email first, then signs in by %s and resumes the requested page', async method => {
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async input => {
    const request = input as Request;
    const path = new URL(request.url).pathname;
    if (path.endsWith('/users/me')) return Response.json({ data: { user: student } });

    const body = await request.json();
    expect(body.email).toBe(student.email);
    if (path.endsWith('/auth/login/code/request')) {
      return Response.json({ data: { resendAfterSeconds: 60 } }, { status: 202 });
    }
    if (path.endsWith('/auth/login/code/verify')) {
      if (body.code === '000000') return Response.json({
        error: { code: 'INVALID_LOGIN_CODE', message: 'The sign-in code is invalid or expired' },
      }, { status: 401 });
      expect(body.code).toBe('012345');
    } else {
      expect(path).toMatch(/\/auth\/login$/);
      expect(body.password).toBe('existing password');
    }
    expect(request.credentials).toBe('include');
    return Response.json({ data: { user: student, accessToken: 'student-access-token', expiresInSeconds: 900 } });
  });
  const store = configureStore({
    reducer: { auth: authReducer, [baseApi.reducerPath]: baseApi.reducer },
    middleware: defaults => defaults().concat(baseApi.middleware),
  });
  const user = userEvent.setup();
  const view = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/login?redirect=%2Fcourses%2Fpython']}>
        <PublicToastProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/courses/python" element={<h1>Python course</h1>} />
          </Routes>
        </PublicToastProvider>
      </MemoryRouter>
    </Provider>,
  );
  try {
    expect(screen.queryByLabelText('Password')).toBeNull();
    await user.type(screen.getByLabelText('Email Address'), student.email);
    await user.click(screen.getByRole('button', { name: 'Email me a sign-in code' }));
    const codeField = await screen.findByLabelText('6-digit sign-in code');
    expect(screen.getByRole('button', { name: /Resend code in/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Use password instead' })).toBeEnabled();

    await user.type(codeField, '000000');
    await user.click(screen.getByRole('button', { name: 'Log In' }));
    expect(await screen.findByText(/That code is incorrect or expired/)).toBeVisible();
    if (method === 'password') {
      await user.click(screen.getByRole('button', { name: 'Use password instead' }));
      const passwordField = screen.getByLabelText('Password');
      const passwordForm = passwordField.closest('form')!;
      expect(within(passwordForm).getByLabelText('Email Address')).toHaveValue(student.email);
      await user.type(passwordField, 'existing password');
    } else {
      await user.clear(codeField);
      await user.type(codeField, '012345');
    }
    await user.click(screen.getByRole('button', { name: 'Log In' }));
    expect(await screen.findByRole('heading', { name: 'Python course' })).toBeVisible();
    expect(store.getState().auth.accessToken).toBe('student-access-token');
  } finally {
    view.unmount();
    store.dispatch(baseApi.util.resetApiState());
    fetchMock.mockRestore();
  }
});
