import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { z } from 'zod';
import {
  AuthShell,
  PublicButton,
  PublicInput,
  usePublicToast,
} from '@/components/public';
import {
  type LoginResponseData,
  useLoginMutation,
  useResendVerificationMutation,
} from '@/features/auth/authApi';
import { useTranslation } from '@/i18n';
import { parseApiError } from '@/lib/apiError';
import { applyValidationDetails, sanitizeRedirectPath } from '@/lib/formErrors';
import { useCooldown } from '@/lib/useCooldown';
import { loginSchema } from '@/lib/validation';
import { LoginCodeForm } from './LoginCodeForm';

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { showToast } = usePublicToast();
  const { t } = useTranslation();
  const [login, { isLoading }] = useLoginMutation();
  const [resendVerification, { isLoading: isResending }] =
    useResendVerificationMutation();
  const { secondsLeft, isCoolingDown, startCooldown } = useCooldown();

  const stateNotice =
    (location.state as { notice?: string } | null)?.notice ?? null;

  const [formError, setFormError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [usePassword, setUsePassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  function finishLogin(user: LoginResponseData['user']) {
    const roles = user.roles ?? [];
    const defaultHome = roles.includes('admin')
      ? '/admin/dashboard'
      : roles.includes('instructor')
        ? '/instructor/dashboard'
        : '/app/dashboard';
    navigate(sanitizeRedirectPath(searchParams.get('redirect'), defaultHome), { replace: true });
  }

  function switchToPassword(email: string) {
    reset({ email, password: '' });
    setUsePassword(true);
  }

  function switchToCode() {
    reset();
    setFormError(null);
    setUnverifiedEmail(null);
    setUsePassword(false);
  }

  const handleResend = async (email: string) => {
    try {
      await resendVerification({ email }).unwrap();
      showToast(t('auth.verificationQueuedToast'), 'success');
    } catch (err) {
      const parsed = parseApiError(err);
      if (parsed.status === 429) {
        startCooldown(parsed.retryAfterSeconds ?? 60);
      }
      showToast(parsed.message, 'error');
    }
  };

  const onSubmit = async (values: LoginFormValues) => {
    setFormError(null);
    setUnverifiedEmail(null);

    try {
      const envelope = await login({
        email: values.email,
        password: values.password,
      }).unwrap();

      finishLogin(envelope.data.user);
    } catch (err) {
      const parsed = parseApiError(err);

      if (parsed.status === 429) {
        startCooldown(parsed.retryAfterSeconds ?? 60);
        setFormError(parsed.message);
        return;
      }

      if (parsed.code === 'EMAIL_NOT_VERIFIED') {
        setUnverifiedEmail(values.email);
        setFormError(t('auth.emailNotVerifiedError'));
        return;
      }

      if (parsed.code === 'ACCOUNT_SUSPENDED') {
        setFormError(t('auth.accountSuspendedError'));
        return;
      }

      if (parsed.code === 'INVALID_CREDENTIALS') {
        setFormError(t('auth.invalidCredentialsError'));
        return;
      }

      if (
        parsed.code === 'REQUEST_ORIGIN_DENIED' ||
        parsed.code === 'CORS_ORIGIN_DENIED'
      ) {
        setFormError(t('auth.corsOriginError'));
        return;
      }

      if (parsed.code === 'VALIDATION_ERROR') {
        const applied = applyValidationDetails(parsed.details, setError);
        if (!applied) {
          setFormError(parsed.message);
        }
        return;
      }

      setFormError(parsed.message);
    }
  };

  return (
    <AuthShell
      panelHeadline={t('auth.loginPanelHeadline')}
      panelSubtitle={t('auth.loginPanelSubtitle')}
      quote={t('auth.loginQuote')}
    >
      <div className="space-y-lg">
        <div className="space-y-xxs">
          <h1 className="text-[32px] font-bold leading-[1.25] text-ink">{t('auth.loginTitle')}</h1>
          <p className="text-[14px] text-ink-secondary">
            {t('auth.newToPathly')}{' '}
            <Link
              to="/register"
              className="font-semibold text-primary hover:text-primary-light"
            >
              {t('auth.createAccountLink')}
            </Link>
          </p>
        </div>

        {stateNotice && !formError && (
          <div
            role="status"
            className="rounded-md bg-primary-wash border border-primary-soft p-sm text-[13px] text-ink"
          >
            {stateNotice}
          </div>
        )}

        {usePassword && formError && (
          <div
            role="alert"
            className="rounded-md bg-error-bg border border-error/30 p-sm text-[13px] text-error space-y-xs"
          >
            <p>{formError}</p>
            {unverifiedEmail && (
              <PublicButton
                variant="link-action"
                disabled={isCoolingDown || isResending}
                onClick={() => handleResend(unverifiedEmail)}
              >
                {isCoolingDown
                  ? t('auth.resendAvailableIn', { seconds: secondsLeft })
                  : t('auth.resendVerificationEmail')}
              </PublicButton>
            )}
          </div>
        )}

        <div hidden={usePassword}>
          <LoginCodeForm active={!usePassword} onSignedIn={finishLogin} onUsePassword={switchToPassword} />
        </div>
        {usePassword && (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-md" noValidate>
            <PublicInput
              label={t('auth.emailAddress')}
              type="email"
              placeholder={t('auth.emailPlaceholder')}
              autoComplete="email"
              error={errors.email?.message}
              {...register('email')}
            />

            <div className="space-y-xs">
              <PublicInput
                label={t('auth.password')}
                type="password"
                placeholder={t('auth.passwordPlaceholder')}
                autoComplete="current-password"
                error={errors.password?.message}
                {...register('password')}
              />
              <div className="flex justify-end">
                <Link
                  to="/forgot-password"
                  className="text-[13px] font-semibold text-primary hover:text-primary-light"
                >
                  {t('auth.forgotPassword')}
                </Link>
              </div>
            </div>

            <PublicButton
              type="submit"
              variant="primary-lg"
              fullWidth
              loading={isLoading}
              disabled={isCoolingDown}
            >
              {isCoolingDown ? t('common.pleaseWait', { seconds: secondsLeft }) : t('nav.logIn')}
            </PublicButton>
            <PublicButton variant="link-action" disabled={isLoading} onClick={switchToCode}>
              {t('auth.useCodeInstead')}
            </PublicButton>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
