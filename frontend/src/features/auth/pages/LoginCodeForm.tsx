import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { PublicButton, PublicInput } from '@/components/public';
import { useLoginMutation, useRequestLoginCodeMutation, type LoginResponseData } from '@/features/auth/authApi';
import { parseApiError } from '@/lib/apiError';
import { useCooldown } from '@/lib/useCooldown';
import { emailOnlySchema, loginCodeSchema } from '@/lib/validation';

interface LoginCodeFormProps {
  active: boolean;
  onSignedIn: (user: LoginResponseData['user']) => void;
  onUsePassword: (email: string) => void;
}

export function LoginCodeForm({ active, onSignedIn, onUsePassword }: LoginCodeFormProps) {
  const [requestCode, { isLoading: isRequesting }] = useRequestLoginCodeMutation();
  const [verifyCode, { isLoading: isVerifying }] = useLoginMutation();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resend = useCooldown();
  const verification = useCooldown();
  const emailForm = useForm({ resolver: zodResolver(emailOnlySchema), defaultValues: { email: '' } });
  const codeForm = useForm({ resolver: zodResolver(loginCodeSchema), defaultValues: { code: '' } });
  const { setFocus } = codeForm;
  const busy = isRequesting || isVerifying;

  useEffect(() => {
    if (active && sentTo) setFocus('code');
  }, [active, sentTo, setFocus]);

  async function sendCode(email: string) {
    setError(null);
    try {
      const { data } = await requestCode({ email }).unwrap();
      setSentTo(email);
      codeForm.reset();
      resend.startCooldown(data.resendAfterSeconds);
    } catch (error) {
      const parsed = parseApiError(error);
      if (parsed.status === 429) resend.startCooldown(parsed.retryAfterSeconds ?? 60);
      setError(parsed.message);
    }
  }

  async function submitCode({ code }: { code: string }) {
    if (!sentTo) return;
    setError(null);
    try {
      const { data } = await verifyCode({ email: sentTo, code }).unwrap();
      onSignedIn(data.user);
    } catch (error) {
      const parsed = parseApiError(error);
      if (parsed.status === 429) verification.startCooldown(parsed.retryAfterSeconds ?? 60);
      codeForm.setError('code', { message: parsed.code === 'INVALID_LOGIN_CODE'
        ? 'That code is incorrect or expired. Check the code or request a new one.' : parsed.message },
      { shouldFocus: true });
    }
  }

  return (
    <div className="space-y-md">
      {error && (
        <p role="alert" className="rounded-md border border-error/30 bg-error-bg p-sm text-[13px] text-error">
          {error}
        </p>
      )}
      {sentTo === null ? (
        <form onSubmit={emailForm.handleSubmit(({ email }) => sendCode(email))} className="space-y-md" noValidate>
          <PublicInput
            label="Email Address"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            error={emailForm.formState.errors.email?.message}
            {...emailForm.register('email')}
          />
          <PublicButton type="submit" variant="primary-lg" fullWidth loading={isRequesting} disabled={resend.isCoolingDown}>
            {resend.isCoolingDown ? `Please wait ${resend.secondsLeft}s` : 'Email me a sign-in code'}
          </PublicButton>
        </form>
      ) : (
        <form onSubmit={codeForm.handleSubmit(submitCode)} className="space-y-md" noValidate>
          <div className="space-y-xxs text-[14px] text-ink-secondary">
            <p>If your account is eligible, a sign-in code will be sent to <strong className="break-all text-ink">{sentTo}</strong>.</p>
            <PublicButton variant="link-action" disabled={busy} onClick={() => { setError(null); setSentTo(null); }}>
              Change email
            </PublicButton>
          </div>
          <PublicInput
            label="6-digit sign-in code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            error={codeForm.formState.errors.code?.message}
            {...codeForm.register('code')}
          />
          <PublicButton type="submit" variant="primary-lg" fullWidth loading={isVerifying} disabled={isRequesting || verification.isCoolingDown}>
            {verification.isCoolingDown ? `Please wait ${verification.secondsLeft}s` : 'Log In'}
          </PublicButton>
          <PublicButton variant="link-action" disabled={busy || resend.isCoolingDown} onClick={() => void sendCode(sentTo)}>
            {resend.isCoolingDown ? `Resend code in ${resend.secondsLeft}s` : 'Resend code'}
          </PublicButton>
        </form>
      )}
      <PublicButton variant="link-action" disabled={busy} onClick={() => onUsePassword(sentTo ?? emailForm.getValues('email'))}>
        {sentTo ? 'Use password instead' : 'Instructor or admin? Use your password'}
      </PublicButton>
    </div>
  );
}
