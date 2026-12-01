import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import type { ApiErrorDetail } from '@/types/api';

export function applyValidationDetails<T extends FieldValues>(
  details: ApiErrorDetail[],
  setError: UseFormSetError<T>,
): boolean {
  let appliedAny = false;
  for (const detail of details) {
    const fieldName = detail.field ?? detail.path;
    if (fieldName) {
      setError(fieldName as Path<T>, {
        type: 'server',
        message: detail.message,
      });
      appliedAny = true;
    }
  }
  return appliedAny;
}

export function sanitizeRedirectPath(raw: string | null | undefined, fallback = '/app/dashboard'): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || /[\r\n\t]/.test(raw)) return fallback;
  const target = new URL(raw, 'https://pathly.invalid');
  if (target.origin !== 'https://pathly.invalid' || /^\/(login|register)\/?$/i.test(target.pathname)) return fallback;
  return raw;
}
