import { configureStore } from '@reduxjs/toolkit';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { expect, it, vi } from 'vitest';
import { baseApi } from '@/app/baseApi';
import authReducer from '@/features/auth/authSlice';

it('opens each public policy from the shared footer without a signed-in account', async () => {
  vi.stubEnv('VITE_SUPPORT_EMAIL', 'support@example.test');
  window.history.replaceState(null, '', '/refund-policy');
  const { AppRouter } = await import('@/routes/AppRouter');
  const store = configureStore({
    reducer: { auth: authReducer, [baseApi.reducerPath]: baseApi.reducer },
    middleware: defaults => defaults().concat(baseApi.middleware),
  });
  const user = userEvent.setup();
  const view = render(<Provider store={store}><AppRouter /></Provider>);

  try {
    expect(screen.getByRole('heading', { level: 1, name: 'Refund Policy' })).toBeVisible();
    expect(screen.getByText(/full refund.*within 14 days of payment confirmation/)).toBeVisible();
    expect(screen.getByText(/rejected if you have watched or completed more than/i)).toBeVisible();
    expect(screen.getByText(/If you later purchase the same course with the same account/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Email Pathly Support' }))
      .toHaveAttribute('href', 'mailto:support@example.test?subject=Course%20refund%20request');

    for (const [title, path] of [
      ['Terms of Service', '/terms-of-service'],
      ['Privacy Policy', '/privacy-policy'],
      ['Cookie Policy', '/cookie-policy'],
      ['Instructor Policy', '/instructor-policy'],
      ['Refund Policy', '/refund-policy'],
    ]) {
      const footerPolicies = screen.getByRole('navigation', { name: 'Footer policies' });
      await user.click(within(footerPolicies).getByRole('link', { name: title }));
      const heading = await screen.findByRole('heading', { level: 1, name: title });
      expect(window.location.pathname).toBe(path);
      expect(heading).toHaveFocus();
      if (path === '/instructor-policy') {
        expect(screen.getByText(/80%/)).toBeVisible();
        expect(screen.getByText(/85%/)).toBeVisible();
      }
    }
  } finally {
    view.unmount();
    store.dispatch(baseApi.util.resetApiState());
    window.history.replaceState(null, '', '/');
    vi.unstubAllEnvs();
  }
});
