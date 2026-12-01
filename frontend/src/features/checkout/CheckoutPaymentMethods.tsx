import { useId } from 'react';
import { cn } from '@/lib/cn';
import type { CheckoutPaymentMethod, PaymentMarket } from './checkoutApi';

const labels = {
  egypt: { title: 'Pay in Egypt', provider: 'Paymob' },
  international: { title: 'Pay internationally', provider: 'Stripe' },
};

export function CheckoutPaymentMethods({ methods, value, disabled, onChange }: {
  methods: CheckoutPaymentMethod[];
  value?: PaymentMarket;
  disabled?: boolean;
  onChange: (market: PaymentMarket) => void;
}) {
  const groupName = useId();
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-xs">
      <legend className="mb-xs text-sm font-semibold text-ink">Payment method</legend>
      {methods.map(({ market, available }) => (
        <label key={market} className={cn(
          'flex items-center gap-sm rounded-md border px-sm py-xs text-sm',
          available ? 'cursor-pointer border-hairline has-checked:border-primary has-checked:bg-primary-wash' : 'border-hairline bg-surface-muted',
        )}>
          <input type="radio" name={groupName} checked={value === market} disabled={!available}
            className="shrink-0 accent-primary" onChange={() => onChange(market)} />
          <span className="min-w-0">
            <span className="block font-medium text-ink">{labels[market].title} · {labels[market].provider}</span>
            {!available && <span className="block text-xs text-ink-secondary">Currently unavailable</span>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
