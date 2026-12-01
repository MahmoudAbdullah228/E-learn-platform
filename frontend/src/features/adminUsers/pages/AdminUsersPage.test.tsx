import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { expect, it, vi } from 'vitest';
import { baseApi } from '@/app/baseApi';
import authReducer from '@/features/auth/authSlice';
import type { AdminUserDto } from '@/features/adminUsers/adminUsersApi';
import { DashboardThemeProvider } from '@/layouts/DashboardThemeProvider';
import AdminUsersPage from './AdminUsersPage';

it.each([true, false])('requires manager permission (%s) to offer admin access controls', async manageAdmins => {
  let target: AdminUserDto = { id: 'target', name: 'Nour Learner', email: 'nour@example.test', roles: ['student'],
    status: 'active', instructorStatus: 'none', emailVerified: true, adminAccessProtected: false, revision: 0 };
  const unverified: AdminUserDto = { ...target, id: 'unverified', name: 'Pending Learner',
    email: 'pending@example.test', emailVerified: false };
  const confirmation = 'Manager password';
  const reason = 'Help reviewing platform operations';
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async input => {
    const request = input as Request;
    if (request.method === 'PATCH') {
      expect(new URL(request.url).pathname).toMatch(/\/admin\/users\/target\/admin-access$/);
      expect(await request.json()).toEqual({ grant: true, expectedRevision: 0, reason, password: confirmation });
      target = { ...target, roles: ['student', 'admin'], revision: 1 };
      return Response.json({ data: { user: target, changed: true } });
    }
    return Response.json({ data: { users: [target, unverified], permissions: { manageAdmins }, pagination: { hasMore: false, nextCursor: null } } });
  });
  const store = configureStore({
    reducer: { auth: authReducer, [baseApi.reducerPath]: baseApi.reducer },
    middleware: defaults => defaults().concat(baseApi.middleware),
  });
  const view = render(<Provider store={store}><DashboardThemeProvider><AdminUsersPage /></DashboardThemeProvider></Provider>);
  try {
    expect(await screen.findByText('Nour Learner')).toBeVisible();
    const grant = screen.queryByRole('button', { name: 'Grant Admin Access' });
    if (!manageAdmins) {
      expect(grant).toBeNull();
      expect(screen.getByText('Admin access management unavailable')).toBeVisible();
      expect(screen.getByRole('button', { name: 'Check access again' })).toBeVisible();
      return;
    }
    expect(screen.getByRole('columnheader', { name: 'Admin Access' })).toBeVisible();
    expect(screen.getByText('Email verification required')).toBeVisible();
    expect(grant).toBeVisible();
    fireEvent.click(grant!);
    const password = await screen.findByLabelText('Your current password');
    const form = password.closest('form')!;
    expect(within(form).getByText(target.email)).toBeInTheDocument();
    fireEvent.change(within(form).getByLabelText('Audit reason'), { target: { value: reason } });
    fireEvent.change(password, { target: { value: confirmation } });
    fireEvent.submit(form);
    expect(await screen.findByRole('button', { name: 'Revoke Admin Access' })).toBeVisible();
  } finally {
    view.unmount();
    store.dispatch(baseApi.util.resetApiState());
    fetchMock.mockRestore();
  }
}, 15_000);
