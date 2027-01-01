// @flow
import type { Transaction } from 'modules/transactions';
import { getI18nSettings } from 'utils/i18n';

export function formatDate(date: Date): string {
  const month = `0${date.getMonth() + 1}`.slice(-2);
  const day = `0${date.getDate()}`.slice(-2);
  return `${date.getFullYear()}-${month}-${day}`;
}

export function getCurrentMonth(): string {
  const { timezone } = getI18nSettings();

  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
    }).formatToParts(new Date());
    const year = parts.find(part => part.type === 'year').value;
    const month = parts.find(part => part.type === 'month').value;
    return `${year}-${month}`;
  } catch (error) {
    return formatDate(new Date()).slice(0, 7);
  }
}

export function shiftMonth(month: string, offset: number): string {
  const [year, monthNumber] = month.split('-').map(Number);
  return formatDate(new Date(year, monthNumber - 1 + offset, 1)).slice(0, 7);
}

export function getMonthLabel(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const { locale } = getI18nSettings();
  const frenchMonths = [
    'janvier',
    'février',
    'mars',
    'avril',
    'mai',
    'juin',
    'juillet',
    'août',
    'septembre',
    'octobre',
    'novembre',
    'décembre',
  ];

  if (locale === 'fr-FR') return `${frenchMonths[monthNumber - 1]} ${year}`;

  return new Date(year, monthNumber - 1, 1).toLocaleDateString(locale, {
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
  const { locale } = getI18nSettings();
  const frenchShortMonths = [
    'janv.',
    'févr.',
    'mars',
    'avr.',
    'mai',
    'juin',
    'juil.',
    'août',
    'sept.',
    'oct.',
    'nov.',
    'déc.',
  ];

  if (locale === 'fr-FR') return `Semaine du ${date.getDate()} ${frenchShortMonths[date.getMonth()]}`;

  return `Week of ${date.toLocaleDateString(locale, { month: 'short', day: 'numeric' })}`;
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
