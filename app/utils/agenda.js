// @flow
import type { Transaction } from 'modules/transactions';

export function formatDate(date: Date): string {
  const month = `0${date.getMonth() + 1}`.slice(-2);
  const day = `0${date.getDate()}`.slice(-2);
  return `${date.getFullYear()}-${month}-${day}`;
}

export function getCurrentMonth(): string {
  return formatDate(new Date()).slice(0, 7);
}

export function shiftMonth(month: string, offset: number): string {
  const [year, monthNumber] = month.split('-').map(Number);
  return formatDate(new Date(year, monthNumber - 1 + offset, 1)).slice(0, 7);
}

export function getMonthLabel(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(year, monthNumber - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function getWeekStart(dateString: string): string {
  const date = new Date(`${dateString}T00:00:00`);
  const day = date.getDay();
  const diff = (day + 6) % 7;
  date.setDate(date.getDate() - diff);
  return formatDate(date);
}

export function getWeekLabel(weekStart: string): string {
  const date = new Date(`${weekStart}T00:00:00`);
  return `Week of ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
}

export function shiftWeek(weekStart: string, offset: number): string {
  const date = new Date(`${weekStart}T00:00:00`);
  date.setDate(date.getDate() + offset * 7);
  return formatDate(date);
}

export function getMonthTransactions(transactions: Transaction[], month: string): Transaction[] {
  return transactions.filter(transaction => {
    if (!transaction.date) return month === getCurrentMonth();
    return transaction.date.startsWith(month);
  });
}

export function getWeekTransactions(transactions: Transaction[], weekStart: string): Transaction[] {
  return transactions.filter(transaction => transaction.date && getWeekStart(transaction.date) === weekStart);
}
