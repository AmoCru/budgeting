// @flow

// Continuing to the next OCR line keeps this line-oriented parser readable.
/* eslint-disable no-continue */

const MONEY_PATTERN = '\\d+[.,]\\d{1,2}';
const TOTAL_MONEY_PATTERN = '\\d+(?:[.,]\\d{1,2})?';
const COLUMN_NUMBER_PATTERN = '\\d+(?:[.,]\\d{1,3})?';
const WEIGHT_PATTERN = '\\d+(?:[.,]\\d{1,3})?';
const TOTAL_PRIORITIES = {
  MONTANT_DU: 100,
  TOTAL_TTC: 95,
  A_PAYER: 90,
  PAYMENT_CARD: 80,
  CASH: 70,
};

const MERCHANTS = [
  { name: 'Intermarché', pattern: /intermarch[ée]/i },
  { name: 'Lidl', pattern: /\blidl\b/i },
  { name: 'Carrefour', pattern: /\bcarrefour\b/i },
  { name: 'E.Leclerc', pattern: /\bleclerc\b/i },
  { name: 'Auchan', pattern: /\bauchan\b/i },
  { name: 'Super U', pattern: /\bsuper\s*u\b/i },
  { name: 'Monoprix', pattern: /\bmonoprix\b/i },
  { name: 'Casino', pattern: /\bcasino\b/i },
  { name: 'Aldi', pattern: /\baldi\b/i },
];

const SKIP_ITEM_PATTERNS = [
  /^(article|arts?\.?|p\.?i\.?|prix|qt[ée]|quantit[ée]|total|montant|a\s+payer|cb\b|carte\b|esp[èe]ces?\b|a\s+rendre|nombre|code\s+tva|r[ée]capitulatif|tva\b|ht\b|ttc\b)/i,
  /^(merci|facebook|ouvert|conservez|aucune|rejoignez|sas\b|entreprise|tel\b|points\b|achat\s+effectu[ée]|votre\s+supermarch[ée]|mes\s+avantages|avantage\b|ancien\s+solde|nouveau\s+solde|retrouvez|bravo\b|defend\b|ma\s+carte)/i,
  /%|https?:|www\./i,
  /^\d{5,}$/,
  /^[|\-\t _=+]+$/,
];

function unique(values) {
  return values.filter((value, index) => values.indexOf(value) === index);
}

export function roundCurrency(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.round((number + Number.EPSILON) * 100) / 100 : 0;
}

export function parseAmount(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (value === null || typeof value === 'undefined') return null;

  let normalized = String(value)
    .trim()
    .replace(/\s/g, '')
    .replace(/EURO|EUR|€/gi, '')
    .replace(/[^\d,.-]/g, '');

  if (!normalized) return null;

  if (normalized.includes(',') && normalized.includes('.')) {
    if (normalized.lastIndexOf(',') > normalized.lastIndexOf('.')) {
      normalized = normalized.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = normalized.replace(/,/g, '');
    }
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.');
  }

  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : null;
}

function cleanLine(line) {
  return String(line || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/(\d)\s*([.,])\s*(\d)/g, '$1$2$3')
    .trim();
}

function isValidDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function makeDate(year, month, day) {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!isValidDate(y, m, d)) return '';
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function isValidDateString(value) {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return Boolean(match && makeDate(match[1], match[2], match[3]));
}

function validTime(hours, minutes) {
  const h = Number(hours);
  const m = Number(minutes);
  if (h < 0 || h > 23 || m < 0 || m > 59) return '';
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function extractDateAndTime(lines, fileName, ocrConfidence) {
  const warnings = [];
  let date = '';
  let time = '';
  const candidates = [];

  lines.forEach((rawLine, index) => {
    const line = cleanLine(rawLine);
    const match = line.match(/\b(\d{2})[\/.-](\d{2})[\/.-](20\d{2})\b/);
    if (!match) return;
    const candidateDate = makeDate(match[3], match[2], match[1]);
    if (!candidateDate) return;
    const timeMatch = line.match(/\b([01]\d|2[0-3])[:h.]([0-5]\d)(?::[0-5]\d)?\b/i);
    candidates.push({
      date: candidateDate,
      time: timeMatch ? validTime(timeMatch[1], timeMatch[2]) : '',
      index,
    });
  });

  const selected = candidates.find(candidate => candidate.time) || candidates[0];
  if (selected) {
    ({ date, time } = selected);
  }

  const name = String(fileName || '');
  const yearFirst = name.match(/(20\d{2})[.-](\d{2})[.-](\d{2})/);
  const dayFirst = name.match(/\b(\d{2})[.-](\d{2})[.-](20\d{2})\b/);
  let filenameDate = '';
  if (yearFirst) filenameDate = makeDate(yearFirst[1], yearFirst[2], yearFirst[3]);
  else if (dayFirst) filenameDate = makeDate(dayFirst[3], dayFirst[2], dayFirst[1]);

  const yearFirstTime = name.match(/^20\d{2}[.-]\d{2}[.-]\d{2}_(\d{2})(\d{2})(\d{2})/);
  const trailingTime = name.match(/-(\d{2})(\d{2})(\d{2})\.[a-z0-9]+$/i);
  const filenameTimeMatch = yearFirstTime || trailingTime;
  const filenameTime = filenameTimeMatch ? validTime(filenameTimeMatch[1], filenameTimeMatch[2]) : '';
  const lowConfidence = typeof ocrConfidence === 'number' && ocrConfidence < 60;

  if (filenameDate && date && date !== filenameDate) {
    warnings.push('DATE_CONFLICT');
    if (lowConfidence) {
      date = filenameDate;
      warnings.push('DATE_FROM_FILENAME');
    }
  } else if (!date && filenameDate) {
    date = filenameDate;
    warnings.push('DATE_FROM_FILENAME');
  }

  if (filenameTime && time && time !== filenameTime) {
    warnings.push('TIME_CONFLICT');
    if (lowConfidence) {
      time = filenameTime;
      warnings.push('TIME_FROM_FILENAME');
    }
  } else if (!time && filenameTime) {
    time = filenameTime;
    warnings.push('TIME_FROM_FILENAME');
  }

  return { date, time, warnings };
}

function detectMerchant(lines) {
  const detected = MERCHANTS.find(merchant => lines.some(line => merchant.pattern.test(cleanLine(line))));
  return detected ? detected.name : '';
}

function getTotalKind(rawLine) {
  const line = cleanLine(rawLine)
    .toUpperCase()
    .replace(/[ÀÂÄ]/g, 'A')
    .replace(/[ÈÊË]/g, 'E');

  if (/^MONTANT\s+DU\b/.test(line)) return 'MONTANT_DU';
  if (/^TOTAL\s+TTC\b/.test(line)) return 'TOTAL_TTC';
  if (/^A\s+PAYER\b/.test(line)) return 'A_PAYER';
  if (/^CB\b/.test(line)) return 'PAYMENT_CARD';
  if (/^CARTE\b/.test(line) && !/^CARTE\s+DE\s+FIDELITE\b/.test(line)) return 'PAYMENT_CARD';
  if (/^ESPECES\b/.test(line)) return 'CASH';
  return '';
}

function firstAmount(line) {
  const match = cleanLine(line).match(new RegExp(`(${TOTAL_MONEY_PATTERN})\\s*(?:EURO|EUR|€)?`, 'i'));
  return match ? parseAmount(match[1]) : null;
}

function extractTotals(lines) {
  const candidates = [];
  lines.forEach((rawLine, lineIndex) => {
    const kind = getTotalKind(rawLine);
    if (!kind) return;
    const value = firstAmount(rawLine);
    if (value === null || value <= 0) return;
    candidates.push({
      kind,
      value: roundCurrency(value),
      lineIndex,
      priority: TOTAL_PRIORITIES[kind],
    });
  });

  if (!candidates.length) return { total: null, candidates: [], firstTotalIndex: -1 };

  const groups = candidates.reduce((all, candidate) => {
    const key = candidate.value.toFixed(2);
    if (!all[key]) all[key] = [];
    all[key].push(candidate);
    return all;
  }, {});

  const sortedCandidates = [...candidates].sort((a, b) => b.priority - a.priority);
  const agreedGroups = Object.keys(groups)
    .map(key => groups[key])
    .filter(group => group.length > 1)
    .sort((a, b) => {
      const priorityDifference = Math.max(...b.map(item => item.priority)) - Math.max(...a.map(item => item.priority));
      return priorityDifference || b.length - a.length;
    });

  const selected = agreedGroups.length
    ? [...agreedGroups[0]].sort((a, b) => b.priority - a.priority)[0]
    : sortedCandidates[0];
  const firstTotalIndex = lines.findIndex(line => Boolean(getTotalKind(line)));

  return {
    total: selected.value,
    candidates,
    firstTotalIndex,
  };
}

function normalizeUnit(unit) {
  const value = String(unit || 'unit').toLowerCase();
  if (value === 'l') return 'L';
  if (['kg', 'g', 'cl', 'ml'].includes(value)) return value;
  return 'unit';
}

function parseMeasurement(rawLine) {
  const line = cleanLine(rawLine);
  const pattern = new RegExp(
    `(${WEIGHT_PATTERN})\\s*(kg|g|l|cl|ml)\\s*[x×*]\\s*(${MONEY_PATTERN})\\s*(?:EURO|EUR|€)?\\s*\/\\s*(kg|g|l|cl|ml)?`,
    'i'
  );
  const match = line.match(pattern);
  if (!match) return null;
  const unit = normalizeUnit(match[2]);
  return {
    quantity: parseAmount(match[1]),
    unit,
    unitPrice: parseAmount(match[3]),
    priceUnit: normalizeUnit(match[4] || unit),
    index: match.index,
    length: match[0].length,
  };
}

function parseAmountOnly(rawLine) {
  const line = cleanLine(rawLine);
  const match = line.match(new RegExp(`^(${MONEY_PATTERN})\\s*(?:EURO|EUR|€)?\\s*([A-Z])?$`, 'i'));
  if (!match) return null;
  return { value: parseAmount(match[1]), taxCode: match[2] ? match[2].toUpperCase() : '' };
}

function convertedQuantity(quantity, unit, priceUnit) {
  if (unit === priceUnit) return quantity;
  if (unit === 'g' && priceUnit === 'kg') return quantity / 1000;
  if (unit === 'kg' && priceUnit === 'g') return quantity * 1000;
  if (unit === 'ml' && priceUnit === 'L') return quantity / 1000;
  if (unit === 'L' && priceUnit === 'ml') return quantity * 1000;
  if (unit === 'cl' && priceUnit === 'L') return quantity / 100;
  if (unit === 'L' && priceUnit === 'cl') return quantity * 100;
  if (unit === 'ml' && priceUnit === 'cl') return quantity / 10;
  if (unit === 'cl' && priceUnit === 'ml') return quantity * 10;
  return null;
}

function makeItem(description, measurement, amount) {
  const cleanedDescription = String(description || '')
    .replace(/^\*\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
  const details = measurement || {
    quantity: 1,
    unit: 'unit',
    unitPrice: amount.value,
    priceUnit: 'unit',
  };
  const item = {
    description: cleanedDescription,
    quantity: Number(details.quantity),
    unit: details.unit,
    unitPrice: Number(details.unitPrice),
    priceUnit: details.priceUnit,
    total: roundCurrency(amount.value),
    taxCode: amount.taxCode || '',
    salePrice: null,
    warnings: [],
  };
  const expectedQuantity = convertedQuantity(item.quantity, item.unit, item.priceUnit);
  if (
    expectedQuantity !== null &&
    Number.isFinite(expectedQuantity) &&
    Math.abs(expectedQuantity * item.unitPrice - item.total) > 0.02
  ) {
    item.warnings.push('ITEM_PRICE_MISMATCH');
  }
  return item;
}

function shouldSkipItemLine(rawLine) {
  const line = cleanLine(rawLine);
  if (!line) return true;
  return SKIP_ITEM_PATTERNS.some(pattern => pattern.test(line));
}

function hasLetters(line) {
  return /[A-Za-zÀ-ÿ]{2}/.test(line);
}

function isDescriptionOnly(line) {
  return hasLetters(line) && !/\d+[.,]\d/.test(line) && !/\d{4,}/.test(line);
}

function nextNonEmptyLine(lines, startIndex, endIndex) {
  for (let index = startIndex; index < endIndex; index += 1) {
    if (cleanLine(lines[index])) return index;
  }
  return -1;
}

function isColumnHeader(rawLine) {
  const line = cleanLine(rawLine).toLowerCase();
  return (
    /(article|produit|d[ée]signation)/.test(line) &&
    /(total|montant)/.test(line) &&
    (/(p\.?\s*u\.?|prix|\bpu\b)/.test(line) || /(qt|quant)/.test(line))
  );
}

function detectColumnOrder(lines, endIndex) {
  const limit = Math.min(endIndex, 40);
  for (let index = 0; index < limit; index += 1) {
    if (!isColumnHeader(lines[index])) continue;
    const line = cleanLine(lines[index]).toLowerCase();
    const priceIndex = line.search(/p\.?\s*u\.?|prix|\bpu\b/);
    const quantityIndex = line.search(/qt|quant/);
    if (priceIndex >= 0 && quantityIndex >= 0) {
      return priceIndex < quantityIndex ? 'price-first' : 'quantity-first';
    }
  }
  return '';
}

function columnCandidateScore(candidate, total) {
  if (
    !Number.isFinite(candidate.quantity) ||
    !Number.isFinite(candidate.unitPrice) ||
    candidate.quantity <= 0 ||
    candidate.unitPrice < 0
  ) {
    return -Infinity;
  }
  let score = Math.abs(candidate.quantity * candidate.unitPrice - total) <= 0.02 ? 8 : -8;
  if (candidate.quantity >= 1) score += 2;
  if (Number.isInteger(candidate.quantity)) score += 4;
  return score;
}

function makeColumnItem(description, firstValue, secondValue, amount, columnOrder) {
  const first = parseAmount(firstValue);
  const second = parseAmount(secondValue);
  const total = parseAmount(amount.value);
  if (total === null) return null;
  const candidates = [
    { quantity: second, unitPrice: first, order: 'price-first' },
    { quantity: first, unitPrice: second, order: 'quantity-first' },
  ].filter(candidate => columnCandidateScore(candidate, total) !== -Infinity);
  if (!candidates.length) return null;
  const preferred = candidates.find(candidate => candidate.order === columnOrder);
  const selected =
    preferred ||
    candidates.reduce(
      (best, candidate) =>
        columnCandidateScore(candidate, total) > columnCandidateScore(best, total) ? candidate : best,
      candidates[0]
    );
  return makeItem(
    description,
    {
      quantity: selected.quantity,
      unit: 'unit',
      unitPrice: selected.unitPrice,
      priceUnit: 'unit',
    },
    { value: total, taxCode: amount.taxCode || '' }
  );
}

function parseWeightedColumns(line) {
  const match = line.match(
    new RegExp(
      `^(.*?)\\s+(${WEIGHT_PATTERN})\\s*(kg|g|l|cl|ml)\\s+(${MONEY_PATTERN})\\s+(${MONEY_PATTERN})\\s*(?:EURO|EUR|€)?\\s*([A-Z])?$`,
      'i'
    )
  );
  if (!match || !hasLetters(match[1])) return null;
  const unit = normalizeUnit(match[3]);
  return makeItem(
    match[1],
    {
      quantity: parseAmount(match[2]),
      unit,
      unitPrice: parseAmount(match[4]),
      priceUnit: unit,
    },
    { value: parseAmount(match[5]), taxCode: match[6] ? match[6].toUpperCase() : '' }
  );
}

function looksLikeUnparsedItem(rawLine) {
  const line = cleanLine(rawLine);
  if (!line || shouldSkipItemLine(line) || detectMerchant([line]) || isDescriptionOnly(line)) return false;
  if (parseMeasurement(line)) return true;
  if (!hasLetters(line) || !/\d/.test(line)) return false;
  const amounts = line.match(new RegExp(MONEY_PATTERN, 'g')) || [];
  const numbers = line.match(new RegExp(COLUMN_NUMBER_PATTERN, 'g')) || [];
  return amounts.length > 0 || numbers.length >= 2;
}

function parseItemLine(rawLine, columnOrder = '') {
  const line = cleanLine(rawLine);
  if (!line || shouldSkipItemLine(line)) return null;

  const measurement = parseMeasurement(line);
  if (measurement && typeof measurement.index === 'number') {
    const description = line.slice(0, measurement.index).trim();
    const remainder = line.slice(measurement.index + measurement.length).trim();
    const amount = parseAmountOnly(remainder);
    if (description && amount && hasLetters(description)) return makeItem(description, measurement, amount);
    const amountBefore = description.match(
      new RegExp(`^(.*?)\\s+(${MONEY_PATTERN})\\s*(?:EURO|EUR|€)?\\s*([A-Z])?$`, 'i')
    );
    if (!remainder && amountBefore && hasLetters(amountBefore[1])) {
      return makeItem(amountBefore[1], measurement, {
        value: parseAmount(amountBefore[2]),
        taxCode: amountBefore[3] ? amountBefore[3].toUpperCase() : '',
      });
    }
  }
  if (measurement) return null;

  const weightedColumns = parseWeightedColumns(line);
  if (weightedColumns) return weightedColumns;

  const columns = line.match(
    new RegExp(
      `^(.*?)\\s+(${COLUMN_NUMBER_PATTERN})\\s+(${COLUMN_NUMBER_PATTERN})\\s+(${MONEY_PATTERN})\\s*(?:EURO|EUR|€)?\\s*([A-Z])?$`,
      'i'
    )
  );
  if (columns && hasLetters(columns[1])) {
    const item = makeColumnItem(
      columns[1],
      columns[2],
      columns[3],
      { value: parseAmount(columns[4]), taxCode: columns[5] ? columns[5].toUpperCase() : '' },
      columnOrder
    );
    if (item) return item;
  }

  const simple = line.match(new RegExp(`^(.*?)\\s+(${MONEY_PATTERN})\\s*(?:EURO|EUR|€)?\\s*([A-Z])?$`, 'i'));
  if (simple && hasLetters(simple[1])) {
    return makeItem(simple[1], null, {
      value: parseAmount(simple[2]),
      taxCode: simple[3] ? simple[3].toUpperCase() : '',
    });
  }

  return null;
}

function extractItems(lines, firstTotalIndex) {
  const endIndex = firstTotalIndex >= 0 ? firstTotalIndex : lines.length;
  const columnOrder = detectColumnOrder(lines, endIndex);
  const items = [];
  let pendingDescription = '';
  let itemRegionStarted = false;
  let unreadableCount = 0;
  const addItem = item => {
    items.push(item);
    itemRegionStarted = true;
  };

  for (let index = 0; index < endIndex; index += 1) {
    const line = cleanLine(lines[index]);
    if (!line) continue;
    if (isColumnHeader(line)) {
      itemRegionStarted = true;
      pendingDescription = '';
      continue;
    }
    if (shouldSkipItemLine(line) || detectMerchant([line])) {
      pendingDescription = '';
      continue;
    }

    const measurement = parseMeasurement(line);
    if (measurement && pendingDescription && typeof measurement.index === 'number') {
      const description = line.slice(0, measurement.index).trim();
      const remainder = line.slice(measurement.index + measurement.length).trim();
      const amount = parseAmountOnly(remainder);
      if (!description && amount) {
        addItem(makeItem(pendingDescription, measurement, amount));
        pendingDescription = '';
        continue;
      }
    }

    const amountOnly = parseAmountOnly(line);
    if (amountOnly && pendingDescription) {
      addItem(makeItem(pendingDescription, null, amountOnly));
      pendingDescription = '';
      continue;
    }

    const parsedItem = parseItemLine(line, columnOrder);
    if (parsedItem) {
      const nextIndex = nextNonEmptyLine(lines, index + 1, endIndex);
      if (
        parsedItem.quantity === 1 &&
        parsedItem.unit === 'unit' &&
        parsedItem.priceUnit === 'unit' &&
        nextIndex >= 0
      ) {
        const nextLine = cleanLine(lines[nextIndex]);
        const nextMeasurement = parseMeasurement(nextLine);
        if (nextMeasurement && typeof nextMeasurement.index === 'number') {
          const nextDescription = nextLine.slice(0, nextMeasurement.index).trim();
          const nextRemainder = nextLine.slice(nextMeasurement.index + nextMeasurement.length).trim();
          const amountOnMeasurement = parseAmountOnly(nextRemainder);
          const afterIndex = nextNonEmptyLine(lines, nextIndex + 1, endIndex);
          const amountAfterMeasurement = afterIndex >= 0 ? parseAmountOnly(lines[afterIndex]) : null;
          if (!nextDescription && !amountOnMeasurement && !amountAfterMeasurement) {
            addItem(
              makeItem(parsedItem.description, nextMeasurement, {
                value: parsedItem.total,
                taxCode: parsedItem.taxCode,
              })
            );
            index = nextIndex;
            pendingDescription = '';
            continue;
          }
        }
      }
      addItem(parsedItem);
      pendingDescription = '';
      continue;
    }

    if (isDescriptionOnly(line)) {
      const nextIndex = nextNonEmptyLine(lines, index + 1, endIndex);
      if (nextIndex >= 0) {
        const nextLine = cleanLine(lines[nextIndex]);
        const nextAmount = parseAmountOnly(nextLine);
        if (nextAmount) {
          addItem(makeItem(line, null, nextAmount));
          index = nextIndex;
          pendingDescription = '';
          continue;
        }

        const nextMeasurement = parseMeasurement(nextLine);
        if (nextMeasurement) {
          const amountIndex = nextNonEmptyLine(lines, nextIndex + 1, endIndex);
          const nextAmountAfterMeasurement = amountIndex >= 0 ? parseAmountOnly(lines[amountIndex]) : null;
          if (nextAmountAfterMeasurement) {
            addItem(makeItem(line, nextMeasurement, nextAmountAfterMeasurement));
            index = amountIndex;
            pendingDescription = '';
            continue;
          }
        }
      }
      pendingDescription = line;
      continue;
    }

    if ((itemRegionStarted || measurement) && looksLikeUnparsedItem(line)) unreadableCount += 1;
    pendingDescription = '';
  }

  if (itemRegionStarted && pendingDescription) unreadableCount += 1;
  return { items, unreadableCount };
}

export function parseReceiptText(text, options = {}) {
  const lines = String(text || '').split(/\r?\n/);
  const warnings = [];
  const ocrConfidence = typeof options.ocrConfidence === 'number' ? options.ocrConfidence : null;
  const { date, time, warnings: dateWarnings } = extractDateAndTime(lines, options.fileName, ocrConfidence);
  const merchant = detectMerchant(lines);
  const totals = extractTotals(lines);
  const { items, unreadableCount } = extractItems(lines, totals.firstTotalIndex);
  const itemsSum = roundCurrency(items.reduce((sum, item) => sum + item.total, 0));
  const totalCandidates = unique(totals.candidates.map(candidate => candidate.value));
  const reconcilingTotals = totals.candidates
    .filter(candidate => items.length && Math.abs(candidate.value - itemsSum) <= 0.05)
    .sort((a, b) => b.priority - a.priority);
  const total = reconcilingTotals.length ? reconcilingTotals[0].value : totals.total;

  warnings.push(...dateWarnings);
  if (!merchant) warnings.push('MISSING_MERCHANT');
  if (!date) warnings.push('MISSING_DATE');
  if (total === null) warnings.push('MISSING_TOTAL');
  if (!items.length) warnings.push('NO_ITEMS');
  if (unreadableCount) warnings.push('UNREADABLE_ITEM_LINES');
  if (totalCandidates.length > 1) warnings.push('COMPETING_TOTALS');
  if (total !== null && items.length && Math.abs(itemsSum - total) > 0.05) {
    warnings.push('TOTAL_MISMATCH');
  }
  if (items.some(item => item.warnings.length)) warnings.push('ITEM_PRICE_MISMATCH');
  if (ocrConfidence !== null && ocrConfidence < 60) warnings.push('LOW_OCR_CONFIDENCE');

  return {
    merchant,
    date,
    time,
    total,
    totalCandidates,
    itemsSum,
    items,
    currency: 'EUR',
    categoryId: '1',
    ocrConfidence,
    warnings: unique(warnings),
  };
}

export function scoreReceiptParse(draft) {
  const value = draft || {};
  const items = Array.isArray(value.items) ? value.items : [];
  const warnings = Array.isArray(value.warnings) ? value.warnings : [];
  const total = parseAmount(value.total);
  let score = 0;
  score += String(value.merchant || '').trim() ? 20 : -30;
  score += isValidDateString(value.date) ? 10 : -15;
  score += total !== null && total > 0 ? 25 : -30;
  score += Math.min(items.length, 50) * 2;
  if (!items.length) score -= 25;
  if (total !== null && total > 0 && items.length) {
    const difference = Math.abs((Number(value.itemsSum) || 0) - total);
    score += difference <= 0.05 ? 120 : -Math.min(100, 20 + difference);
  }
  const penalties = {
    MISSING_MERCHANT: 10,
    MISSING_DATE: 5,
    MISSING_TOTAL: 10,
    NO_ITEMS: 20,
    UNREADABLE_ITEM_LINES: 18,
    COMPETING_TOTALS: 4,
    TOTAL_MISMATCH: 20,
    ITEM_PRICE_MISMATCH: 6,
    LOW_OCR_CONFIDENCE: 8,
  };
  warnings.forEach(code => {
    score -= penalties[code] || 0;
  });
  if (typeof value.ocrConfidence === 'number') {
    score += Math.max(0, Math.min(100, value.ocrConfidence)) / 5;
  }
  return score;
}

export function selectBestReceiptParseIndex(drafts) {
  if (!Array.isArray(drafts) || !drafts.length) return -1;
  let bestIndex = 0;
  let bestScore = scoreReceiptParse(drafts[0]);
  for (let index = 1; index < drafts.length; index += 1) {
    const score = scoreReceiptParse(drafts[index]);
    if (score > bestScore) {
      bestIndex = index;
      bestScore = score;
    }
  }
  return bestIndex;
}

export function normalizeProductName(description) {
  const value = String(description || '').toLowerCase();
  const withoutAccents = typeof value.normalize === 'function' ? value.normalize('NFD') : value;
  return withoutAccents
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function validateReceiptDraft(draft) {
  const errors = [];
  const value = draft || {};
  if (!String(value.merchant || '').trim()) errors.push('MERCHANT_REQUIRED');
  if (!isValidDateString(value.date)) errors.push('DATE_REQUIRED');
  const total = parseAmount(value.total);
  if (total === null || total <= 0) errors.push('TOTAL_REQUIRED');
  if (!Array.isArray(value.items) || !value.items.length) errors.push('ITEMS_REQUIRED');

  if (Array.isArray(value.items)) {
    const invalidItem = value.items.some(item => {
      const line = item || {};
      const quantity = parseAmount(line.quantity);
      const unitPrice = parseAmount(line.unitPrice);
      const itemTotal = parseAmount(line.total);
      const hasSalePrice = !(line.salePrice === '' || line.salePrice === null || typeof line.salePrice === 'undefined');
      const salePrice = hasSalePrice ? parseAmount(line.salePrice) : null;
      return (
        !String(line.description || '').trim() ||
        quantity === null ||
        quantity <= 0 ||
        unitPrice === null ||
        unitPrice < 0 ||
        itemTotal === null ||
        itemTotal < 0 ||
        (hasSalePrice && (salePrice === null || salePrice < 0))
      );
    });
    if (invalidItem) errors.push('ITEM_FIELDS_REQUIRED');

    const incompatibleUnits = value.items.some(item => {
      const line = item || {};
      const unit = normalizeUnit(line.unit);
      const priceUnit = normalizeUnit(line.priceUnit || unit);
      return unit !== priceUnit && convertedQuantity(1, unit, priceUnit) === null;
    });
    if (incompatibleUnits) errors.push('ITEM_UNITS_INCOMPATIBLE');
  }

  return unique(errors);
}

export function sanitizeReceiptDraft(draft) {
  const value = draft || {};
  const items = Array.isArray(value.items) ? value.items : [];
  return {
    merchant: String(value.merchant || '').trim(),
    date: value.date || '',
    time: value.time || '',
    total: roundCurrency(parseAmount(value.total)),
    currency: 'EUR',
    categoryId: String(value.categoryId || '1'),
    ocrConfidence: typeof value.ocrConfidence === 'number' ? value.ocrConfidence : null,
    warnings: Array.isArray(value.warnings) ? unique(value.warnings) : [],
    items: items.map(item => {
      const line = item || {};
      const quantity = parseAmount(line.quantity);
      const unitPrice = parseAmount(line.unitPrice);
      const salePrice =
        line.salePrice === '' || line.salePrice === null || typeof line.salePrice === 'undefined'
          ? null
          : parseAmount(line.salePrice);
      return {
        description: String(line.description || '').trim(),
        quantity: quantity === null ? 0 : quantity,
        unit: normalizeUnit(line.unit),
        unitPrice: unitPrice === null ? 0 : unitPrice,
        priceUnit: normalizeUnit(line.priceUnit || line.unit),
        total: roundCurrency(parseAmount(line.total)),
        taxCode: String(line.taxCode || '').toUpperCase(),
        salePrice,
        warnings: Array.isArray(line.warnings) ? unique(line.warnings) : [],
      };
    }),
  };
}

export function summarizeReceipts(receipts) {
  const safeReceipts = Array.isArray(receipts) ? receipts : [];
  const productsByKey = {};
  const monthsByKey = {};
  let totalSpent = 0;
  let itemCount = 0;
  let hasSalePrices = false;
  let totalRevenue = 0;
  let totalProfit = 0;
  let pricedCost = 0;

  safeReceipts.forEach(receipt => {
    const receiptTotal = Number(receipt.total) || 0;
    totalSpent += receiptTotal;
    const month = receipt.date ? String(receipt.date).slice(0, 7) : 'undated';
    if (!monthsByKey[month]) monthsByKey[month] = { month, total: 0, receiptCount: 0 };
    monthsByKey[month].total += receiptTotal;
    monthsByKey[month].receiptCount += 1;

    const items = Array.isArray(receipt.items) ? receipt.items : [];
    items.forEach(item => {
      itemCount += 1;
      const name = normalizeProductName(item.description);
      if (!name) return;
      const unit = normalizeUnit(item.unit);
      const priceUnit = normalizeUnit(item.priceUnit || unit);
      const quantity = Number(item.quantity) || 0;
      const converted = convertedQuantity(quantity, unit, priceUnit);
      const pricingUnit = converted === null ? unit : priceUnit;
      const pricingQuantity = converted === null ? quantity : converted;
      const key = `${name}|${pricingUnit}`;
      if (!productsByKey[key]) {
        productsByKey[key] = {
          key,
          name: item.description,
          unit: pricingUnit,
          quantity: 0,
          totalSpent: 0,
          lineCount: 0,
          receiptIds: {},
          averageUnitPrice: 0,
          revenue: 0,
          pricedCost: 0,
          profit: 0,
          hasSalePrices: false,
          lastPurchase: '',
        };
      }
      const product = productsByKey[key];
      const lineTotal = Number(item.total) || 0;
      product.quantity += pricingQuantity;
      product.totalSpent += lineTotal;
      product.lineCount += 1;
      product.receiptIds[receipt.id] = true;
      if (receipt.date && receipt.date > product.lastPurchase) product.lastPurchase = receipt.date;

      const hasSalePrice =
        converted !== null &&
        item.salePrice !== null &&
        item.salePrice !== '' &&
        typeof item.salePrice !== 'undefined' &&
        Number.isFinite(Number(item.salePrice));
      if (hasSalePrice) {
        const revenue = Number(item.salePrice) * pricingQuantity;
        hasSalePrices = true;
        product.hasSalePrices = true;
        product.revenue += revenue;
        product.pricedCost += lineTotal;
        product.profit += revenue - lineTotal;
        totalRevenue += revenue;
        pricedCost += lineTotal;
        totalProfit += revenue - lineTotal;
      }
    });
  });

  const products = Object.keys(productsByKey)
    .map(key => {
      const product = productsByKey[key];
      return {
        key: product.key,
        name: product.name,
        unit: product.unit,
        quantity: Math.round(product.quantity * 1000) / 1000,
        totalSpent: roundCurrency(product.totalSpent),
        lineCount: product.lineCount,
        purchaseCount: Object.keys(product.receiptIds).length,
        averageUnitPrice: product.quantity ? roundCurrency(product.totalSpent / product.quantity) : 0,
        revenue: roundCurrency(product.revenue),
        pricedCost: roundCurrency(product.pricedCost),
        profit: roundCurrency(product.profit),
        hasSalePrices: product.hasSalePrices,
        marginPercent: product.revenue ? Math.round((product.profit / product.revenue) * 1000) / 10 : null,
        lastPurchase: product.lastPurchase,
      };
    })
    .sort((a, b) => b.totalSpent - a.totalSpent || a.name.localeCompare(b.name));

  const monthly = Object.keys(monthsByKey)
    .map(key => ({
      month: monthsByKey[key].month,
      total: roundCurrency(monthsByKey[key].total),
      receiptCount: monthsByKey[key].receiptCount,
    }))
    .sort((a, b) => {
      if (a.month === 'undated') return 1;
      if (b.month === 'undated') return -1;
      return a.month.localeCompare(b.month);
    });

  const receiptCount = safeReceipts.length;
  return {
    totalSpent: roundCurrency(totalSpent),
    receiptCount,
    averageBasket: receiptCount ? roundCurrency(totalSpent / receiptCount) : 0,
    itemCount,
    productCount: products.length,
    products,
    monthly,
    topProduct: products[0] || null,
    hasSalePrices,
    totalRevenue: roundCurrency(totalRevenue),
    pricedCost: roundCurrency(pricedCost),
    totalProfit: roundCurrency(totalProfit),
    marginPercent: totalRevenue ? Math.round((totalProfit / totalRevenue) * 1000) / 10 : null,
  };
}
