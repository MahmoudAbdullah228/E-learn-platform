export const couponCommissionBps = 1500;
export const couponDiscountMinor = originalAmount => Number(BigInt(originalAmount) * 5n / 100n);

export function toCouponQuote(snapshot) {
  return { code: snapshot.code, originalAmountMinor: snapshot.originalAmountMinor, discountMinor: snapshot.discountMinor,
    amountMinor: snapshot.originalAmountMinor - snapshot.discountMinor };
}
