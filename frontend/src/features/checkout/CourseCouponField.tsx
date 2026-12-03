import { useState } from 'react';
import { useTranslation } from '@/i18n';
import { formatEgpPrice } from '@/lib/formatters';
import type { CouponQuoteDto } from './checkoutApi';

export function CourseCouponField({ initialCode, quote, error, disabled, onApply, onClear }: {
  initialCode: string;
  quote?: CouponQuoteDto;
  error?: string;
  disabled: boolean;
  onApply: (code: string) => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const [code, setCode] = useState(initialCode);

  return (
    <form className="space-y-2" onSubmit={event => {
      event.preventDefault();
      if (!disabled && code.trim()) onApply(code.trim().toUpperCase());
    }}>
      <label htmlFor="course-coupon-code" className="text-sm font-semibold text-ink">{t('public.couponCode')}</label>
      <div className="flex flex-wrap items-center gap-2">
        <input id="course-coupon-code" value={code} maxLength={24} autoComplete="off" disabled={disabled}
          onChange={event => { setCode(event.target.value); onClear(); }}
          className="h-11 min-w-0 flex-1 rounded-lg border border-border px-3 text-sm uppercase text-ink" />
        <button type={quote ? 'button' : 'submit'} disabled={disabled || !code.trim()}
          onClick={quote ? () => { setCode(''); onClear(); } : undefined}
          className="min-h-11 rounded-lg border border-border px-3 text-sm font-semibold text-teal-800 disabled:opacity-50">
          {quote ? t('common.remove') : t('public.apply')}
        </button>
      </div>
      {quote && <p role="status" className="text-sm font-semibold text-teal-800">{t('public.couponApplied', { code: quote.code, amount: formatEgpPrice(quote.discountMinor) })}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </form>
  );
}
