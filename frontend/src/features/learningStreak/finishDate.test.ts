import { describe, expect, it } from 'vitest';
import { estimateFinishDate } from './finishDate';

describe('estimateFinishDate', () => {
  it('counts the current study date as the first study day', () => {
    expect(estimateFinishDate('2026-11-30', 1800, 30)).toEqual({ date: '2026-11-30', label: 'Today' });
    expect(estimateFinishDate('2026-11-30', 1801, 30)?.date).toBe('2026-12-01');
  });

  it('recalculates at a new pace and handles a year rollover', () => {
    expect(estimateFinishDate('2026-12-31', 3600, 30)?.date).toBe('2027-01-01');
    expect(estimateFinishDate('2026-12-31', 3600, 60)?.label).toBe('Today');
  });

  it('omits the estimate when no study remains', () => {
    expect(estimateFinishDate('2026-11-30', 0, 30)).toBeNull();
  });
});
