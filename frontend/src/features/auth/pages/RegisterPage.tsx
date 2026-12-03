import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import type { z } from 'zod';
import {
  AuthShell,
  PublicButton,
  PublicInput,
  usePublicToast,
} from '@/components/public';
import {
  useRegisterMutation,
  useResendVerificationMutation,
} from '@/features/auth/authApi';
import { useTranslation } from '@/i18n';
import { parseApiError } from '@/lib/apiError';
import { applyValidationDetails } from '@/lib/formErrors';
import { useCooldown } from '@/lib/useCooldown';
import { registerSchema } from '@/lib/validation';

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { showToast } = usePublicToast();
  const { t } = useTranslation();
  const [registerUser, { isLoading }] = useRegisterMutation();
  const [resendVerification, { isLoading: isResending }] =
    useResendVerificationMutation();
  const { secondsLeft, isCoolingDown, startCooldown } = useCooldown();

  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [deliveryDelayed, setDeliveryDelayed] = useState(false);
  const [existingEmailConflict, setExistingEmailConflict] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });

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

  const onSubmit = async (values: RegisterFormValues) => {
    setFormError(null);
    setExistingEmailConflict(null);

    try {
      await registerUser({
        name: values.name,
        email: values.email,
        password: values.password,
      }).unwrap();
      setDeliveryDelayed(false);
      setSubmittedEmail(values.email);
    } catch (err) {
      const parsed = parseApiError(err);

      if (parsed.status === 429) {
        startCooldown(parsed.retryAfterSeconds ?? 60);
        setFormError(parsed.message);
        return;
      }

      if (parsed.code === 'EMAIL_DELIVERY_UNAVAILABLE') {
        setDeliveryDelayed(true);
        setSubmittedEmail(values.email);
        return;
      }

      if (parsed.code === 'RESOURCE_ALREADY_EXISTS') {
        setExistingEmailConflict(values.email);
        setFormError(t('auth.existingAccountError'));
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

  if (submittedEmail) {
    return (
      <AuthShell
        panelHeadline={t('auth.registerVerifyHeadline')}
        panelSubtitle={t('auth.registerVerifySubtitle')}
        benefits={[
          t('auth.registerVerifyBenefit1'),
          t('auth.registerVerifyBenefit2'),
          t('auth.registerVerifyBenefit3'),
        ]}
      >
        <div className="space-y-lg text-center md:text-start">
          <div className="h-14 w-14 rounded-full bg-primary-tint text-primary flex items-center justify-center mx-auto md:mx-0">
            <MailCheck className="h-7 w-7" />
          </div>

          <div className="space-y-xs">
            <h1 className="text-[32px] font-bold leading-[1.25] text-ink">
              {t('auth.checkYourEmail')}
            </h1>
            <p className="text-[14px] text-ink-secondary leading-[1.6]">
              {deliveryDelayed
                ? t('auth.registerDelayedBody', { email: submittedEmail })
                : t('auth.registerSentBody', { email: submittedEmail })}
            </p>
          </div>

          <div className="space-y-sm pt-xs">
            <PublicButton
              variant="primary-lg"
              fullWidth
              loading={isResending}
              disabled={isCoolingDown}
              onClick={() => handleResend(submittedEmail)}
            >
              {isCoolingDown
                ? t('auth.resendAvailableIn', { seconds: secondsLeft })
                : t('auth.resendVerificationBtn')}
            </PublicButton>

            <div className="text-center text-[14px] text-ink-secondary pt-xs">
              {t('auth.alreadyVerified')}{' '}
              <Link
                to="/login"
                className="font-semibold text-primary hover:text-primary-light"
              >
                {t('nav.logIn')}
              </Link>
            </div>
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      panelHeadline={t('auth.registerHeadline')}
      panelSubtitle={t('auth.registerSubtitle')}
      benefits={[
        t('auth.registerBenefit1'),
        t('auth.registerBenefit2'),
        t('auth.registerBenefit3'),
      ]}
    >
      <div className="space-y-lg">
        <div className="space-y-xxs">
          <h1 className="text-[32px] font-bold leading-[1.25] text-ink">
            {t('auth.createAccountTitle')}
          </h1>
          <p className="text-[14px] text-ink-secondary">
            {t('auth.alreadyHaveAccount')}{' '}
            <Link
              to="/login"
              className="font-semibold text-primary hover:text-primary-light"
            >
              {t('nav.logIn')}
            </Link>
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            className="rounded-md bg-error-bg border border-error/30 p-sm text-[13px] text-error space-y-xs"
          >
            <p>{formError}</p>
            {existingEmailConflict && (
              <div className="flex flex-wrap gap-sm">
                <PublicButton
                  variant="link-action"
                  disabled={isCoolingDown || isResending}
                  onClick={() => handleResend(existingEmailConflict)}
                >
                  {isCoolingDown
                    ? t('auth.waitSeconds', { seconds: secondsLeft })
                    : t('auth.resendVerificationEmail')}
                </PublicButton>
                <Link
                  to="/login"
                  className="text-[13px] font-semibold text-ink hover:text-primary"
                >
                  {t('auth.goToLogin')}
                </Link>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-md" noValidate>
          <PublicInput
            label={t('auth.fullName')}
            placeholder={t('auth.namePlaceholder')}
            autoComplete="name"
            error={errors.name?.message}
            {...register('name')}
          />

          <PublicInput
            label={t('auth.emailAddress')}
            type="email"
            placeholder={t('auth.emailPlaceholder')}
            autoComplete="email"
            error={errors.email?.message}
            {...register('email')}
          />

          <PublicInput
            label={t('auth.password')}
            type="password"
            placeholder={t('auth.newPasswordPlaceholder')}
            autoComplete="new-password"
            helperText={t('auth.passwordHelper')}
            error={errors.password?.message}
            {...register('password')}
          />

          <PublicInput
            label={t('auth.confirmPassword')}
            type="password"
            placeholder={t('auth.confirmPasswordPlaceholder')}
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />

          <PublicButton
            type="submit"
            variant="primary-lg"
            fullWidth
            loading={isLoading}
            disabled={isCoolingDown}
          >
            {isCoolingDown
              ? t('common.pleaseWait', { seconds: secondsLeft })
              : t('auth.createAccountTitle')}
          </PublicButton>
        </form>
      </div>
    </AuthShell>
  );
}
