import {
  normalizeProductName,
  parseAmount,
  parseReceiptText,
  sanitizeReceiptDraft,
  selectBestReceiptParseIndex,
  summarizeReceipts,
  validateReceiptDraft,
} from '../receiptUtils';

const intermarcheText = `Intermarché
MARCHE EXEMPLE
ENTREPRISE INDEPENDANTE
12 RUE DU TEST
75000 PARIS
TEL : 0000000000
PRODUCT ALPHA 2,50 EUR A
PRODUCT BETA 3,25 EUR A
PRODUCT GAMMA 1,75 EUR A
PRODUCT GAMMA 1,75 EUR A
PRODUCT DELTA 2,00 EUR A
WEIGHTED FRUIT
1,250 kg X 2,40EURO/kg
3,00 EUR A
PRODUCT BETA 3,25 EUR A
PRODUCT EPSILON 1,20 EUR A
PRODUCT BETA 3,25 EUR A
*PRODUCT ZETA 4,00 EUR A
MONTANT DU 25,95 EUR
CB SANS CONTACT 25,95 EUR
Nombre d'articles vendus= 10
TOTAL ELIGIBLE TRD 25,95 EUR
A RENDRE 0,00 EUR
ESPECES 0,00 EUR
RECAPITULATIF TVA
A 5,50% 24,60 1,35 25,95
CARTE DE FIDELITE EXEMPLE
AVANTAGE FIDELITE
PRODUCT ALPHA 0,50
TOTAL AVANTAGES CARTE CUMULES 0,50
10:15:36 20/05/2024
MERCI DE VOTRE VISITE`;

const weightedGramText = `LIDL
WEIGHTED PRODUCT
500 g X 2,00 EURO/kg
1,00 EUR A
A payer 1,00
Carte 1,00
20/05/2024 10:15`;

describe('receipt utilities', () => {
  describe('parseAmount', () => {
    it('parses French and international amount formats', () => {
      expect(parseAmount('31,47 EUR')).toBe(31.47);
      expect(parseAmount('1 234,56 €')).toBe(1234.56);
      expect(parseAmount('1,234.56')).toBe(1234.56);
      expect(parseAmount('not an amount')).toBeNull();
    });
  });

  describe('parseReceiptText', () => {
    it('extracts and reconciles a synthetic Intermarché receipt', () => {
      const receipt = parseReceiptText(intermarcheText, {
        fileName: 'receipt-intermarche.pdf',
      });

      expect(receipt.merchant).toBe('Intermarché');
      expect(receipt.date).toBe('2024-05-20');
      expect(receipt.time).toBe('10:15');
      expect(receipt.total).toBe(25.95);
      expect(receipt.items).toHaveLength(10);
      expect(receipt.itemsSum).toBe(25.95);
      expect(receipt.warnings).toEqual([]);
      expect(receipt.items[5]).toMatchObject({
        description: 'WEIGHTED FRUIT',
        quantity: 1.25,
        unit: 'kg',
        unitPrice: 2.4,
        priceUnit: 'kg',
        total: 3,
      });
    });

    it('parses Lidl price, quantity and total columns and flags competing totals', () => {
      const receipt = parseReceiptText(
        `LIDL
PRODUCT ALPHA 1.25 1 1.25 E
PRODUCT BETA 2.50 1 2.50 A
PRODUCT GAMMA 0.75 2 1.50 A
A payer 5,25
Carte 5,30
20/05/2024 10:15:36`,
        { fileName: 'receipt.png', ocrConfidence: 55 }
      );

      expect(receipt.merchant).toBe('Lidl');
      expect(receipt.date).toBe('2024-05-20');
      expect(receipt.time).toBe('10:15');
      expect(receipt.items).toHaveLength(3);
      expect(receipt.items[2]).toMatchObject({ description: 'PRODUCT GAMMA', quantity: 2, total: 1.5 });
      expect(receipt.itemsSum).toBe(5.25);
      expect(receipt.total).toBe(5.25);
      expect(receipt.warnings).toEqual(expect.arrayContaining(['COMPETING_TOTALS', 'LOW_OCR_CONFIDENCE']));
    });

    it('repairs spaced OCR decimals and reconciles the selected total with product lines', () => {
      const receipt = parseReceiptText(
        `LIDL
Article P.U. Qté Total
PRODUCT ALPHA 3 . 29 1 3 . 29 E
PRODUCT BETA 0, 29 2 0, 58 A
PRODUCT GAMMA 1.25 1 1.25 A
TOTAL TTC 9,99
CB 5,12
31/12/2024 12:00`,
        { ocrConfidence: 55 }
      );

      expect(receipt.items).toHaveLength(3);
      expect(receipt.items[1]).toMatchObject({ quantity: 2, unitPrice: 0.29, total: 0.58 });
      expect(receipt.itemsSum).toBe(5.12);
      expect(receipt.total).toBe(5.12);
      expect(receipt.warnings).not.toContain('TOTAL_MISMATCH');
      expect(receipt.warnings).not.toContain('UNREADABLE_ITEM_LINES');
    });

    it('supports quantity-first Lidl columns declared by the header', () => {
      const receipt = parseReceiptText(`LIDL
Article Qté P.U. Total
PRODUCT ALPHA 2 0,29 0,58 A
PRODUCT BETA 1 3,29 3,29 E
A payer 3,87
Carte 3,87
20/05/2024 10:15`);

      expect(receipt.items[0]).toMatchObject({ quantity: 2, unitPrice: 0.29, total: 0.58 });
      expect(receipt.items[1]).toMatchObject({ quantity: 1, unitPrice: 3.29, total: 3.29 });
      expect(receipt.itemsSum).toBe(3.87);
      expect(receipt.warnings).toEqual([]);
    });

    it('keeps weighted details that follow a description and line total', () => {
      const receipt = parseReceiptText(`LIDL
WEIGHTED FRUIT 3,00 EUR A
1,250 kg X 2,40 EURO/kg
NEXT PRODUCT 1,00 EUR A
A payer 4,00
Carte 4,00
20/05/2024 10:15`);

      expect(receipt.items).toHaveLength(2);
      expect(receipt.items[0]).toMatchObject({
        description: 'WEIGHTED FRUIT',
        quantity: 1.25,
        unit: 'kg',
        unitPrice: 2.4,
        priceUnit: 'kg',
        total: 3,
      });
      expect(receipt.itemsSum).toBe(4);
      expect(receipt.warnings).toEqual([]);
    });

    it('supports same-line trailing measurements and weighted column layouts', () => {
      const sameLine = parseReceiptText(`LIDL
WEIGHTED FRUIT 3,00 EUR A 1,250 kg X 2,40 EURO/kg
A payer 3,00
Carte 3,00
20/05/2024 10:15`);
      const columns = parseReceiptText(`LIDL
WEIGHTED FRUIT 1,250 kg 2,40 3,00 A
A payer 3,00
Carte 3,00
20/05/2024 10:15`);

      expect(sameLine.items[0]).toMatchObject({ quantity: 1.25, unit: 'kg', unitPrice: 2.4, total: 3 });
      expect(columns.items[0]).toMatchObject({ quantity: 1.25, unit: 'kg', unitPrice: 2.4, total: 3 });
    });

    it('warns when a likely product row remains unreadable', () => {
      const receipt = parseReceiptText(`LIDL
PRODUCT ALPHA 3,29 1 3,29 E
PRODUCT BROKEN 3,29 1 E
A payer 3,29
Carte 3,29
20/05/2024 10:15`);

      expect(receipt.items).toHaveLength(1);
      expect(receipt.warnings).toContain('UNREADABLE_ITEM_LINES');
    });

    it('selects the OCR candidate with the strongest reconciled parse', () => {
      const strong = parseReceiptText(
        `LIDL
PRODUCT ALPHA 3,29 1 3,29 E
A payer 3,29
Carte 3,29
20/05/2024 10:15`,
        { ocrConfidence: 55 }
      );
      const weak = parseReceiptText('LIDL\nA payer 9,99', { ocrConfidence: 25 });

      expect(selectBestReceiptParseIndex([weak, strong])).toBe(1);
      expect(selectBestReceiptParseIndex([strong, weak])).toBe(0);
      expect(selectBestReceiptParseIndex([])).toBe(-1);
    });

    it('converts grams when checking a kilogram unit price', () => {
      const receipt = parseReceiptText(weightedGramText);

      expect(receipt.items).toHaveLength(1);
      expect(receipt.items[0]).toMatchObject({ quantity: 500, unit: 'g', priceUnit: 'kg', total: 1 });
      expect(receipt.items[0].warnings).toEqual([]);
      expect(receipt.warnings).not.toContain('ITEM_PRICE_MISMATCH');
    });

    it('keeps the product description for same-line Markdown OCR measurements', () => {
      const receipt = parseReceiptText(`Intermarché
WEIGHTED FRUIT | |
| 1,250 kg X 2,40EURO/kg | 3,00 EUR A |
MONTANT DU | 3,00 EUR |
CB | 3,00 EUR |
10:15:36 20/05/2024`);

      expect(receipt.items).toHaveLength(1);
      expect(receipt.items[0]).toMatchObject({
        description: 'WEIGHTED FRUIT',
        quantity: 1.25,
        unit: 'kg',
        unitPrice: 2.4,
        priceUnit: 'kg',
        total: 3,
      });
      expect(receipt.itemsSum).toBe(3);
      expect(receipt.warnings).toEqual([]);
    });

    it('does not turn an orphaned measurement into a unit product', () => {
      const receipt = parseReceiptText(`Intermarché
| 1,250 kg X 2,40EURO/kg | 3,00 EUR A |
MONTANT DU | 3,00 EUR |
CB | 3,00 EUR |
10:15:36 20/05/2024`);

      expect(receipt.items).toEqual([]);
      expect(receipt.warnings).toEqual(expect.arrayContaining(['NO_ITEMS']));
    });

    it('uses filename date and time only as flagged fallbacks', () => {
      const receipt = parseReceiptText('LIDL\nA payer 10,00\nCarte 10,00', {
        fileName: '2024.05.20_101536_example.png',
      });

      expect(receipt.date).toBe('2024-05-20');
      expect(receipt.time).toBe('10:15');
      expect(receipt.warnings).toEqual(
        expect.arrayContaining(['DATE_FROM_FILENAME', 'TIME_FROM_FILENAME', 'NO_ITEMS'])
      );
    });

    it('prefers filename date and time when low-confidence OCR conflicts', () => {
      const receipt = parseReceiptText('LIDL\nPoints exprimés le 01/01/2020 08:05\nA payer 10,00\nCarte 10,00', {
        fileName: '2024.05.20_101536_example.png',
        ocrConfidence: 25,
      });

      expect(receipt.date).toBe('2024-05-20');
      expect(receipt.time).toBe('10:15');
      expect(receipt.warnings).toEqual(
        expect.arrayContaining([
          'DATE_CONFLICT',
          'DATE_FROM_FILENAME',
          'TIME_CONFLICT',
          'TIME_FROM_FILENAME',
          'LOW_OCR_CONFIDENCE',
        ])
      );
    });

    it('returns review warnings instead of throwing on unreadable text', () => {
      const receipt = parseReceiptText('unreadable OCR output');
      expect(receipt.items).toEqual([]);
      expect(receipt.total).toBeNull();
      expect(receipt.warnings).toEqual(
        expect.arrayContaining(['MISSING_MERCHANT', 'MISSING_DATE', 'MISSING_TOTAL', 'NO_ITEMS'])
      );
    });
  });

  describe('validation and sanitizing', () => {
    it('accepts a complete parsed receipt and excludes review-only data', () => {
      const parsed = parseReceiptText(intermarcheText);
      parsed.rawText = 'sensitive OCR text';
      parsed.items[0].reviewId = 'review-only';
      const sanitized = sanitizeReceiptDraft(parsed);

      expect(validateReceiptDraft(sanitized)).toEqual([]);
      expect(sanitized.rawText).toBeUndefined();
      expect(sanitized.items[0].reviewId).toBeUndefined();
    });

    it('reports missing required fields', () => {
      expect(validateReceiptDraft({ merchant: '', date: '', total: null, items: [] })).toEqual(
        expect.arrayContaining(['MERCHANT_REQUIRED', 'DATE_REQUIRED', 'TOTAL_REQUIRED', 'ITEMS_REQUIRED'])
      );
    });

    it('rejects invalid dates, quantities, unit prices and sale prices', () => {
      const valid = sanitizeReceiptDraft(parseReceiptText(intermarcheText));
      const invalid = {
        ...valid,
        date: '2024-02-30',
        items: [{ ...valid.items[0], quantity: 0, unitPrice: -1, salePrice: 'not-a-price' }],
      };

      expect(validateReceiptDraft(invalid)).toEqual(expect.arrayContaining(['DATE_REQUIRED', 'ITEM_FIELDS_REQUIRED']));
      expect(sanitizeReceiptDraft({ ...valid, items: [{ ...valid.items[0], quantity: 0 }] }).items[0].quantity).toBe(0);
    });

    it('rejects incompatible quantity and pricing units', () => {
      const valid = sanitizeReceiptDraft(parseReceiptText(intermarcheText));
      const invalid = {
        ...valid,
        items: [{ ...valid.items[0], unit: 'unit', priceUnit: 'kg' }],
      };

      expect(validateReceiptDraft(invalid)).toContain('ITEM_UNITS_INCOMPATIBLE');
    });
  });

  describe('summarizeReceipts', () => {
    const receipts = [
      {
        id: 'r1',
        date: '2024-05-20',
        total: 10,
        items: [
          {
            description: 'PRODUCT ALPHA',
            quantity: 1,
            unit: 'unit',
            priceUnit: 'unit',
            total: 4,
            salePrice: 6,
          },
          {
            description: 'Product alpha',
            quantity: 1,
            unit: 'unit',
            priceUnit: 'unit',
            total: 6,
            salePrice: null,
          },
        ],
      },
      {
        id: 'r2',
        date: '2024-06-01',
        total: 3,
        items: [
          {
            description: 'WEIGHTED FRUIT',
            quantity: 1.25,
            unit: 'kg',
            priceUnit: 'kg',
            total: 3,
            salePrice: 4,
          },
        ],
      },
    ];

    it('aggregates spending, products, months and priced-only margin', () => {
      const summary = summarizeReceipts(receipts);

      expect(summary.totalSpent).toBe(13);
      expect(summary.receiptCount).toBe(2);
      expect(summary.averageBasket).toBe(6.5);
      expect(summary.itemCount).toBe(3);
      expect(summary.products).toHaveLength(2);
      expect(summary.products[0]).toMatchObject({
        name: 'PRODUCT ALPHA',
        quantity: 2,
        totalSpent: 10,
        purchaseCount: 1,
        profit: 2,
        hasSalePrices: true,
      });
      expect(summary.totalRevenue).toBe(11);
      expect(summary.pricedCost).toBe(7);
      expect(summary.totalProfit).toBe(4);
      expect(summary.monthly.map(month => month.month)).toEqual(['2024-05', '2024-06']);
    });

    it('uses quantity converted to the pricing unit for weighted average price and margin', () => {
      const parsed = parseReceiptText(weightedGramText);
      parsed.items[0].salePrice = 3;
      const summary = summarizeReceipts([{ id: 'weighted', date: '2024-05-20', total: 1, items: parsed.items }]);

      expect(summary.products[0]).toMatchObject({
        key: 'weighted product|kg',
        quantity: 0.5,
        unit: 'kg',
        averageUnitPrice: 2,
        revenue: 1.5,
        pricedCost: 1,
        profit: 0.5,
      });
      expect(summary.totalRevenue).toBe(1.5);
      expect(summary.totalProfit).toBe(0.5);
    });

    it('does not calculate margin from incompatible legacy units', () => {
      const summary = summarizeReceipts([
        {
          id: 'legacy',
          date: '2024-05-20',
          total: 2,
          items: [
            {
              description: 'LEGACY PRODUCT',
              quantity: 1,
              unit: 'unit',
              priceUnit: 'kg',
              total: 2,
              salePrice: 3,
            },
          ],
        },
      ]);

      expect(summary.products[0]).toMatchObject({
        key: 'legacy product|unit',
        quantity: 1,
        unit: 'unit',
        averageUnitPrice: 2,
        hasSalePrices: false,
        profit: 0,
      });
      expect(summary.hasSalePrices).toBe(false);
      expect(summary.totalRevenue).toBe(0);
    });

    it('does not invent margin for unpriced products', () => {
      const summary = summarizeReceipts([
        {
          id: 'r3',
          date: '2024-06-02',
          total: 2,
          items: [
            {
              description: 'PRODUCT BETA',
              quantity: 1,
              unit: 'unit',
              priceUnit: 'unit',
              total: 2,
              salePrice: '',
            },
          ],
        },
      ]);

      expect(summary.hasSalePrices).toBe(false);
      expect(summary.totalProfit).toBe(0);
      expect(summary.products[0].hasSalePrices).toBe(false);
      expect(summary.products[0].marginPercent).toBeNull();
    });
  });

  it('normalizes product names across case, accents and punctuation', () => {
    expect(normalizeProductName('  Produit été à la crème ')).toBe('produit ete a la creme');
    expect(normalizeProductName('*A.B-C TEST')).toBe('a b c test');
  });
});
