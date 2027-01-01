// @flow
import { getI18nSettings } from 'utils/i18n';

export type FormattedAmount = {
  text: string,
  isNegative: boolean,
};

export default function formatAmount(amount: number, showSign: boolean = true): FormattedAmount {
  const { locale, currency } = getI18nSettings();
  const isNegative = amount < 0;
  let formatValue;

  if (locale === 'fr-FR' && currency === 'EUR') {
    const [integer, decimal] = Math.abs(amount)
      .toFixed(2)
      .split('.');
    const groupedInteger = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    formatValue = `${groupedInteger},${decimal} €`;
  } else {
    formatValue = Math.abs(amount).toLocaleString(locale, {
      style: 'currency',
      currency,
    });
  }

  return {
    text: `${isNegative && showSign ? '-' : ''}${formatValue}`,
    isNegative,
  };
}
