import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { parseApiError } from '@/lib/apiError';
import { useCreateInstructorCouponMutation, useDisableInstructorCouponMutation, useListInstructorCouponsQuery } from '../instructorCouponsApi';

const dateFormatter = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });
const inputClass = 'h-11 w-full min-w-0 rounded-lg border border-border bg-white px-3 text-sm text-ink';
const buttonClass = 'min-h-11 rounded-lg border border-border px-3 text-sm font-semibold text-teal-800 hover:bg-teal-50 disabled:opacity-50';

export function InstructorCoupons({ courseId, slug, canCreate }: { courseId: string; slug: string; canCreate: boolean }) {
  const heading = useId();
  const list = useListInstructorCouponsQuery(courseId);
  const [create, creation] = useCreateInstructorCouponMutation();
  const [disable, disabling] = useDisableInstructorCouponMutation();
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean }>();

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    try {
      await create({ courseId, code: String(fields.get('code')),
        expiresAt: new Date(String(fields.get('expiresAt'))).toISOString(), maxUses: Number(fields.get('maxUses')) }).unwrap();
      form.reset();
      setFeedback({ message: 'Coupon created.' });
    } catch (error) {
      setFeedback({ message: parseApiError(error, 'Unable to create this coupon.').message, error: true });
    }
  }

  async function handleDisable(couponId: string) {
    try {
      await disable({ courseId, couponId }).unwrap();
      setFeedback({ message: 'Coupon disabled.' });
    } catch (error) {
      setFeedback({ message: parseApiError(error, 'Unable to disable this coupon.').message, error: true });
    }
  }

  async function copyLink(path: string) {
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
      setFeedback({ message: 'Coupon link copied.' });
    } catch {
      setFeedback({ message: 'Use the coupon link to copy its address.', error: true });
    }
  }

  return (
    <section aria-labelledby={heading} className="space-y-4 rounded-xxl border border-teal-100 bg-white p-5 shadow-card">
      <div>
        <h2 id={heading} className="text-lg font-bold text-ink">Course coupons</h2>
        <p className="mt-1 text-sm text-ink-nav">Students save 5% on their first paid purchase. Your share is 85% of the discounted price.</p>
      </div>
      {canCreate && (
        <form onSubmit={event => void handleCreate(event)} className="grid items-end gap-3 rounded-xl bg-teal-50 p-3 sm:grid-cols-3 xl:grid-cols-[1fr_1.4fr_0.7fr_auto]">
          <label className="space-y-1 text-sm font-semibold text-ink">Code
            <input name="code" required minLength={3} maxLength={24} pattern={'[A-Za-z0-9][A-Za-z0-9\\-]{2,23}'}
              placeholder="AHMED5" className={`${inputClass} uppercase`} />
          </label>
          <label className="space-y-1 text-sm font-semibold text-ink">Expires (local time)
            <input type="datetime-local" name="expiresAt" required className={inputClass} />
          </label>
          <label className="space-y-1 text-sm font-semibold text-ink">Usage limit
            <input type="number" name="maxUses" min={1} max={10000} required defaultValue={25} className={inputClass} />
          </label>
          <button className={`${buttonClass} bg-white`} type="submit" disabled={creation.isLoading}>Create coupon</button>
        </form>
      )}
      {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'text-sm text-red-700' : 'text-sm text-teal-800'}>{feedback.message}</p>}
      {list.isError ? (
        <button type="button" className={buttonClass} onClick={() => void list.refetch()}>Retry loading coupons</button>
      ) : list.isLoading ? <p role="status" className="text-sm text-ink-nav">Loading coupons…</p> : (
        <ul className="divide-y divide-border">
          {(list.currentData?.data.coupons ?? []).map(coupon => {
            const path = `/courses/${encodeURIComponent(slug)}?coupon=${encodeURIComponent(coupon.code)}`;
            return (
              <li key={coupon.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-bold text-ink [overflow-wrap:anywhere]">{coupon.code}</p>
                  <p className="text-sm text-ink-nav">{coupon.status === 'disabled' ? 'Disabled' : coupon.status === 'expired' ? 'Expired' : dateFormatter.format(new Date(coupon.expiresAt))} · Limit {coupon.maxUses}</p>
                </div>
                {coupon.status === 'active' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={path} className="text-sm font-semibold text-teal-800 underline">Open link</Link>
                    <button type="button" className={buttonClass} onClick={() => void copyLink(path)}>Copy link</button>
                    <button type="button" className={buttonClass} disabled={disabling.isLoading} onClick={() => void handleDisable(coupon.id)}>Disable</button>
                  </div>
                )}
              </li>
            );
          })}
          {list.currentData?.data.coupons.length === 0 && <li className="text-sm text-ink-nav">No coupons yet.</li>}
        </ul>
      )}
    </section>
  );
}
