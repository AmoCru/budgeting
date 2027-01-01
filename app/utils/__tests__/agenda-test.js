import { shiftMonth, getWeekStart, shiftWeek, getMonthTransactions, getWeekTransactions } from '../agenda';

describe('agenda utils', () => {
  it('moves between months and years', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  });

  it('groups dates into Monday-based weeks', () => {
    expect(getWeekStart('2026-01-07')).toBe('2026-01-05');
    expect(shiftWeek('2026-01-05', 1)).toBe('2026-01-12');
  });

  it('filters transactions by month and week', () => {
    const transactions = [
      { id: 1, categoryId: '1', description: 'Food', value: -10, date: '2026-01-05' },
      { id: 2, categoryId: '1', description: 'Travel', value: -20, date: '2026-02-01' },
    ];

    expect(getMonthTransactions(transactions, '2026-01')).toEqual([transactions[0]]);
    expect(getWeekTransactions(transactions, '2026-01-05')).toEqual([transactions[0]]);
  });
});
