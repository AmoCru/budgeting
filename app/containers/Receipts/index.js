// @flow
import * as React from 'react';
import { connect } from 'react-redux';
import transactionReducer from 'modules/transactions';
import categoryReducer from 'modules/categories';
import receiptsReducer, { actions as receiptActions } from 'modules/receipts';
import type { Receipt } from 'modules/receipts';
import { categoriesById, inflowCategories } from 'modules/defaults';
import { injectAsyncReducers } from 'store';
import { extractReceiptText } from 'utils/receiptOcr';
import {
  parseReceiptText,
  selectBestReceiptParseIndex,
  summarizeReceipts,
  validateReceiptDraft,
} from 'utils/receiptUtils';
import formatAmount from 'utils/formatAmount';
import { getMonthLabel } from 'utils/agenda';
import { t } from 'utils/i18n';
import styles from './style.scss';

injectAsyncReducers({
  transactions: transactionReducer,
  categories: categoryReducer,
  receipts: receiptsReducer,
});

type ReceiptsProps = {
  receipts: Receipt[],
  categories: Object,
  importReceipt: Function,
  deleteReceipt: Function,
};

type ReceiptsState = {
  draft: ?Object,
  rawText: string,
  fileName: string,
  manualText: string,
  showManual: boolean,
  isProcessing: boolean,
  progress: number,
  status: string,
  error: string,
  success: string,
};

export class Receipts extends React.Component<ReceiptsProps, ReceiptsState> {
  state = {
    draft: null,
    rawText: '',
    fileName: '',
    manualText: '',
    showManual: false,
    isProcessing: false,
    progress: 0,
    status: '',
    error: '',
    success: '',
  };

  reviewId = 0;

  nextReviewId = () => {
    this.reviewId += 1;
    return `review-${this.reviewId}`;
  };

  withReviewIds = draft => ({
    ...draft,
    items: draft.items.map(item => ({ ...item, reviewId: this.nextReviewId() })),
  });

  formatCurrency = (value: any): string => {
    if (value === null || typeof value === 'undefined' || value === '') return t('Not available');
    const amount = Number(value);
    return formatAmount(Number.isFinite(amount) ? amount : 0).text;
  };

  formatQuantity = (quantity: number, unit: string): string =>
    `${Number(quantity) || 0}${unit === 'unit' ? '' : ` ${unit}`}`;

  formatProductMargin = (product: Object): string => {
    if (!product.hasSalePrices) return t('Not available');
    const percentage = product.marginPercent === null ? '' : ` (${product.marginPercent}%)`;
    return `${this.formatCurrency(product.profit)}${percentage}`;
  };

  formatDate = (date: string): string => {
    if (!date) return t('No date');
    const [year, month, day] = date.split('-');
    return `${day}/${month}/${year}`;
  };

  formatMonth = (month: string): string => (month === 'undated' ? t('No date') : getMonthLabel(month));

  getProgressLabel = (progress: Object): string => {
    if (progress.status === 'pdf-text-page') {
      return `${t('Extracting PDF text')} ${progress.pageNumber}/${progress.pageCount}`;
    }
    if (progress.status === 'pdf-page') {
      return `${t('Rendering PDF page')} ${progress.pageNumber}/${progress.pageCount}`;
    }
    if (progress.status === 'ocr-page') {
      const pass = progress.passCount ? `, ${t('OCR pass')} ${progress.passNumber}/${progress.passCount}` : '';
      return `${t('Reading page')} ${progress.pageNumber}/${progress.pageCount}${pass}`;
    }
    if (progress.status === 'image-preprocessing') return t('Preparing image...');
    return t('OCR in progress...');
  };

  getErrorMessage = (error: Error): string => {
    const messages = {
      FILE_TOO_LARGE: t('The file exceeds the 10 MB limit.'),
      UNSUPPORTED_FILE: t('Choose a PDF, PNG, JPEG or WebP file.'),
      OCR_LIBRARY_DOWNLOAD_FAILED: t('The OCR engine could not be downloaded. Check your connection and try again.'),
      OCR_LIBRARY_UNAVAILABLE: t('The OCR engine could not be started. Please try again.'),
      IMAGE_READ_FAILED: t('The image could not be read. Try a clearer photo or paste the receipt text.'),
      IMAGE_PREPROCESSING_FAILED: t('The image could not be prepared. Try another file or paste the receipt text.'),
      FILE_READ_FAILED: t('The file could not be read. Please try again.'),
      BROWSER_REQUIRED: t('Receipt extraction requires a browser.'),
    };
    return messages[error.message] || t('Receipt extraction failed. Check the file or paste the receipt text below.');
  };

  getWarningMessage = (code: string, draft: Object): string => {
    switch (code) {
      case 'MISSING_MERCHANT':
        return t('Merchant not detected; please enter it.');
      case 'MISSING_DATE':
        return t('Date not detected; please enter it.');
      case 'MISSING_TOTAL':
        return t('Total not detected; please enter it.');
      case 'NO_ITEMS':
        return t('No product lines detected; please add them manually.');
      case 'UNREADABLE_ITEM_LINES':
        return t('Some product lines could not be read; please add or correct them.');
      case 'LOW_RESOLUTION_IMAGE':
        return t('Low-resolution image; check every extracted value.');
      case 'OCR_PASS_FAILED':
        return t('One OCR pass failed; review the available result carefully.');
      case 'PDF_OCR_FALLBACK':
        return t('No usable PDF text layer was found; OCR was used. Check every extracted value.');
      case 'COMPETING_TOTALS':
        return `${t('Several totals were detected:')} ${draft.totalCandidates
          .map(value => this.formatCurrency(value))
          .join(', ')}.`;
      case 'TOTAL_MISMATCH':
        return `${t('Detected lines total')} ${this.formatCurrency(draft.itemsSum)} ${t(
          'but the selected receipt total is'
        )} ${this.formatCurrency(draft.total)}.`;
      case 'ITEM_PRICE_MISMATCH':
        return t('Some quantity × unit price values do not match the line totals.');
      case 'LOW_OCR_CONFIDENCE':
        return `${t('OCR confidence is low')} (${Math.round(draft.ocrConfidence || 0)}%).`;
      case 'DATE_FROM_FILENAME':
        return t('Date inferred from the file name; please verify it.');
      case 'DATE_CONFLICT':
        return t('OCR and file name dates differ; please verify the date.');
      case 'TIME_FROM_FILENAME':
        return t('Time inferred from the file name; please verify it.');
      case 'TIME_CONFLICT':
        return t('OCR and file name times differ; please verify the time.');
      case 'PDF_PAGES_TRUNCATED':
        return t('Only the first five PDF pages were processed.');
      default:
        return code;
    }
  };

  getValidationMessage = (code: string): string => {
    const messages = {
      MERCHANT_REQUIRED: t('Enter the merchant.'),
      DATE_REQUIRED: t('Enter a valid date.'),
      TOTAL_REQUIRED: t('Enter a total greater than zero.'),
      ITEMS_REQUIRED: t('Add at least one product line.'),
      ITEM_FIELDS_REQUIRED: t('Complete each product description and check its amounts.'),
      ITEM_UNITS_INCOMPATIBLE: t('Choose compatible quantity and price units.'),
    };
    return messages[code] || code;
  };

  processFile = async (file: File) => {
    this.setState({
      isProcessing: true,
      progress: 0,
      status: t('Preparing receipt...'),
      error: '',
      success: '',
      draft: null,
      rawText: '',
      fileName: file.name,
    });

    try {
      const result = await extractReceiptText(file, progress => {
        this.setState({ progress: progress.progress || 0, status: this.getProgressLabel(progress) });
      });
      const ocrCandidates = result.candidates && result.candidates.length ? result.candidates : [result];
      const parsedCandidates = ocrCandidates.map(candidate =>
        parseReceiptText(candidate.text, {
          fileName: file.name,
          ocrConfidence: candidate.confidence,
        })
      );
      const selectedIndex = selectBestReceiptParseIndex(parsedCandidates);
      const safeIndex = selectedIndex >= 0 ? selectedIndex : 0;
      const parsed = parsedCandidates[safeIndex];
      if (result.truncated) parsed.warnings.push('PDF_PAGES_TRUNCATED');
      parsed.warnings.push(...(result.warnings || []));
      parsed.warnings = parsed.warnings.filter((value, index, values) => values.indexOf(value) === index);
      this.setState({
        draft: this.withReviewIds(parsed),
        rawText: ocrCandidates[safeIndex].text,
        isProcessing: false,
        progress: 1,
        status: '',
      });
    } catch (error) {
      this.setState({
        isProcessing: false,
        status: '',
        error: this.getErrorMessage(error),
      });
    }
  };

  handleFileChange = async (event: Object) => {
    const input = event.target;
    const file = input.files && input.files[0];
    if (!file) return;
    await this.processFile(file);
    input.value = '';
  };

  handleManualAnalyze = () => {
    const { manualText } = this.state;
    if (!manualText.trim()) {
      this.setState({ error: t('Paste the receipt text first.') });
      return;
    }
    const parsed = parseReceiptText(manualText, { fileName: '' });
    this.setState({
      draft: this.withReviewIds(parsed),
      rawText: manualText,
      fileName: '',
      error: '',
      success: '',
    });
  };

  updateDraftField = (field: string, value: any) => {
    const { draft } = this.state;
    if (!draft) return;
    this.setState({ draft: { ...draft, [field]: value }, error: '', success: '' });
  };

  updateItem = (index: number, field: string, value: any) => {
    const { draft } = this.state;
    if (!draft) return;
    const items = draft.items.map((item, itemIndex) => {
      if (itemIndex !== index) return item;
      return { ...item, [field]: value };
    });
    this.setState({ draft: { ...draft, items }, error: '', success: '' });
  };

  addItem = () => {
    const { draft } = this.state;
    if (!draft) return;
    const newItem = {
      reviewId: this.nextReviewId(),
      description: '',
      quantity: 1,
      unit: 'unit',
      unitPrice: 0,
      priceUnit: 'unit',
      total: 0,
      taxCode: '',
      salePrice: null,
      warnings: [],
    };
    this.setState({ draft: { ...draft, items: [...draft.items, newItem] } });
  };

  removeItem = (index: number) => {
    const { draft } = this.state;
    if (!draft) return;
    this.setState({ draft: { ...draft, items: draft.items.filter((item, itemIndex) => itemIndex !== index) } });
  };

  cancelReview = () => {
    this.setState({ draft: null, rawText: '', fileName: '', error: '', success: '' });
  };

  saveReceipt = () => {
    const { draft } = this.state;
    const errors = validateReceiptDraft(draft);
    if (errors.length) {
      this.setState({ error: errors.map(code => this.getValidationMessage(code)).join(' ') });
      return;
    }

    try {
      const receipt = this.props.importReceipt(draft);
      this.setState({
        draft: null,
        rawText: '',
        fileName: '',
        manualText: '',
        showManual: false,
        error: '',
        success: `${t('Receipt saved:')} ${receipt.merchant}, ${this.formatCurrency(receipt.total)}.`,
      });
    } catch (error) {
      const prefix = 'INVALID_RECEIPT:';
      const message = String(error.message || '');
      const codes =
        message.indexOf(prefix) === 0
          ? message
              .slice(prefix.length)
              .split(',')
              .filter(Boolean)
          : [];
      this.setState({
        error: codes.length
          ? codes.map(code => this.getValidationMessage(code)).join(' ')
          : t('The receipt could not be saved. Please review the fields and try again.'),
      });
    }
  };

  deleteReceipt = (receipt: Receipt) => {
    // Both records are removed together, so deletion requires explicit confirmation.
    // eslint-disable-next-line no-alert
    if (window.confirm(t('Delete this receipt and its linked transaction?'))) {
      this.props.deleteReceipt(receipt);
      this.setState({ success: t('Receipt deleted.'), error: '' });
    }
  };

  renderImportCard() {
    const { isProcessing, progress, status, error, success, showManual, manualText, draft } = this.state;
    return (
      <section className={styles.card}>
        <h2 className={styles.cardTitle}>{t('Import a receipt')}</h2>
        <p className={styles.cardSubtitle}>
          {t('Choose a PDF or a photo, then review the extracted data before saving.')}
        </p>
        <div className={styles.filePickers}>
          <div className={styles.filePicker}>
            <label htmlFor="receipt-pdf-file">{t('PDF file (text or scan)')}</label>
            <input
              id="receipt-pdf-file"
              className={styles.fileInput}
              type="file"
              accept="application/pdf,.pdf"
              aria-label={t('PDF file (text or scan)')}
              onChange={this.handleFileChange}
              disabled={isProcessing}
            />
          </div>
          <div className={styles.filePicker}>
            <label htmlFor="receipt-photo-file">{t('Photo (PNG, JPEG or WebP)')}</label>
            <input
              id="receipt-photo-file"
              className={styles.fileInput}
              type="file"
              accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
              aria-label={t('Photo (PNG, JPEG or WebP)')}
              onChange={this.handleFileChange}
              disabled={isProcessing}
            />
          </div>
        </div>
        <p className={styles.privacyNote}>
          {t(
            'Internet is required to download PDF.js or the OCR engine on first use. Receipt files and extracted text are processed locally and are not uploaded.'
          )}
        </p>
        {isProcessing ? (
          <div className={styles.progressPanel} role="status">
            <span>{status}</span>
            <progress max={1} value={progress} />
            <span>{Math.round(progress * 100)}%</span>
          </div>
        ) : null}
        {error && !draft ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        {success ? (
          <p className={styles.success} role="status">
            {success}
          </p>
        ) : null}
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={() => this.setState(state => ({ showManual: !state.showManual }))}
        >
          {t('Paste receipt text instead')}
        </button>
        {showManual ? (
          <div className={styles.manualPanel}>
            <label className={styles.field} htmlFor="receipt-manual-text">
              <span>{t('Receipt text')}</span>
              <textarea
                id="receipt-manual-text"
                value={manualText}
                rows={8}
                onChange={event => this.setState({ manualText: event.target.value })}
              />
            </label>
            <button type="button" className={styles.secondaryButton} onClick={this.handleManualAnalyze}>
              {t('Analyze text')}
            </button>
          </div>
        ) : null}
      </section>
    );
  }

  renderReview(draft: Object) {
    const { rawText, error, fileName } = this.state;
    const { categories } = this.props;
    const editedItemsSum = draft.items.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
    const totalDifference = Math.abs(editedItemsSum - (Number(draft.total) || 0)) > 0.05;

    return (
      <section className={styles.card}>
        <div className={styles.sectionHeading}>
          <div>
            <h2 className={styles.cardTitle}>{t('Review extracted data')}</h2>
            <p className={styles.cardSubtitle}>{t('Check every field. Nothing is saved until you confirm.')}</p>
            {fileName ? <p className={styles.cardSubtitle}>{fileName}</p> : null}
          </div>
          <button type="button" className={styles.secondaryButton} onClick={this.cancelReview}>
            {t('Cancel')}
          </button>
        </div>

        {draft.warnings.length ? (
          <ul className={styles.warnings}>
            {draft.warnings.map(code => <li key={code}>{this.getWarningMessage(code, draft)}</li>)}
          </ul>
        ) : null}

        <div className={styles.receiptFields}>
          <label className={styles.field} htmlFor="receipt-merchant">
            <span>{t('Merchant')}</span>
            <input
              id="receipt-merchant"
              value={draft.merchant}
              onChange={event => this.updateDraftField('merchant', event.target.value)}
            />
          </label>
          <label className={styles.field} htmlFor="receipt-date">
            <span>{t('Date')}</span>
            <input
              id="receipt-date"
              type="date"
              value={draft.date}
              onChange={event => this.updateDraftField('date', event.target.value)}
            />
          </label>
          <label className={styles.field} htmlFor="receipt-time">
            <span>{t('Time')}</span>
            <input
              id="receipt-time"
              type="time"
              value={draft.time}
              onChange={event => this.updateDraftField('time', event.target.value)}
            />
          </label>
          <label className={styles.field} htmlFor="receipt-total">
            <span>{t('Receipt total')}</span>
            <input
              id="receipt-total"
              type="number"
              min="0"
              step="0.01"
              value={draft.total === null ? '' : draft.total}
              onChange={event => this.updateDraftField('total', event.target.value)}
            />
          </label>
          <label className={styles.field} htmlFor="receipt-category">
            <span>{t('Category')}</span>
            <select
              id="receipt-category"
              value={draft.categoryId}
              onChange={event => this.updateDraftField('categoryId', event.target.value)}
            >
              {Object.keys(categories)
                .filter(categoryId => !inflowCategories.includes(categoryId))
                .map(categoryId => (
                  <option key={categoryId} value={categoryId}>
                    {categories[categoryId]}
                  </option>
                ))}
            </select>
          </label>
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.itemTable}>
            <thead>
              <tr>
                <th>{t('Product')}</th>
                <th>{t('Quantity')}</th>
                <th>{t('Unit')}</th>
                <th>{t('Unit price')}</th>
                <th>{t('Price unit')}</th>
                <th>{t('Line total')}</th>
                <th>{t('Tax')}</th>
                <th>{t('Sale price / price unit (optional)')}</th>
                <th>
                  <span className={styles.srOnly}>{t('Actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {draft.items.map((item, index) => (
                <tr key={item.reviewId}>
                  <td>
                    <input
                      aria-label={t('Product')}
                      value={item.description}
                      onChange={event => this.updateItem(index, 'description', event.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      aria-label={t('Quantity')}
                      type="number"
                      min="0"
                      step="any"
                      value={item.quantity}
                      onChange={event => this.updateItem(index, 'quantity', event.target.value)}
                    />
                  </td>
                  <td>
                    <select
                      aria-label={t('Unit')}
                      value={item.unit}
                      onChange={event => this.updateItem(index, 'unit', event.target.value)}
                    >
                      <option value="unit">{t('unit')}</option>
                      <option value="kg">kg</option>
                      <option value="g">g</option>
                      <option value="L">L</option>
                      <option value="cl">cl</option>
                      <option value="ml">ml</option>
                    </select>
                  </td>
                  <td>
                    <input
                      aria-label={t('Unit price')}
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.unitPrice}
                      onChange={event => this.updateItem(index, 'unitPrice', event.target.value)}
                    />
                  </td>
                  <td>
                    <select
                      aria-label={t('Price unit')}
                      value={item.priceUnit}
                      onChange={event => this.updateItem(index, 'priceUnit', event.target.value)}
                    >
                      <option value="unit">{t('unit')}</option>
                      <option value="kg">kg</option>
                      <option value="g">g</option>
                      <option value="L">L</option>
                      <option value="cl">cl</option>
                      <option value="ml">ml</option>
                    </select>
                  </td>
                  <td>
                    <input
                      aria-label={t('Line total')}
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.total}
                      onChange={event => this.updateItem(index, 'total', event.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      aria-label={t('Tax')}
                      maxLength={1}
                      value={item.taxCode}
                      onChange={event => this.updateItem(index, 'taxCode', event.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      aria-label={t('Sale price / price unit (optional)')}
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.salePrice === null || typeof item.salePrice === 'undefined' ? '' : item.salePrice}
                      onChange={event => this.updateItem(index, 'salePrice', event.target.value)}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className={styles.deleteButton}
                      aria-label={`${t('Remove item')} ${index + 1}`}
                      onClick={() => this.removeItem(index)}
                    >
                      ×
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <button type="button" className={styles.secondaryButton} onClick={this.addItem}>
          {t('Add product line')}
        </button>
        <div className={totalDifference ? styles.reconciliationWarning : styles.reconciliation}>
          {t('Edited lines total')}: <strong>{this.formatCurrency(editedItemsSum)}</strong> | {t('Receipt total')}:{' '}
          <strong>{this.formatCurrency(draft.total)}</strong>
        </div>

        {rawText ? (
          <details className={styles.rawText}>
            <summary>{t('View extracted text (not saved)')}</summary>
            <pre>{rawText}</pre>
          </details>
        ) : null}

        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        <div className={styles.reviewActions}>
          <button type="button" className={styles.secondaryButton} onClick={this.cancelReview}>
            {t('Cancel')}
          </button>
          <button type="button" className={styles.primaryButton} onClick={this.saveReceipt}>
            {t('Save receipt')}
          </button>
        </div>
      </section>
    );
  }

  renderDashboard() {
    const { receipts } = this.props;
    const summary = summarizeReceipts(receipts);

    if (!receipts.length) {
      return (
        <section className={`${styles.card} ${styles.emptyState}`}>
          <h2 className={styles.cardTitle}>{t('No receipts yet')}</h2>
          <p>{t('Import your first receipt to see spending and product KPIs here.')}</p>
        </section>
      );
    }

    const maxMonth = summary.monthly.reduce((max, month) => Math.max(max, month.total), 0);
    const maxProduct = summary.products.length ? summary.products[0].totalSpent : 0;
    const recentReceipts = [...receipts]
      .sort(
        (a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || '')
      )
      .slice(0, 5);

    return (
      <div className={styles.dashboard}>
        <div className={styles.kpiGrid}>
          <article className={styles.kpiCard}>
            <span>{t('Total spending')}</span>
            <strong>{this.formatCurrency(summary.totalSpent)}</strong>
            <small>
              {summary.receiptCount} {t('receipts')}
            </small>
          </article>
          <article className={styles.kpiCard}>
            <span>{t('Average basket')}</span>
            <strong>{this.formatCurrency(summary.averageBasket)}</strong>
            <small>{t('per receipt')}</small>
          </article>
          <article className={styles.kpiCard}>
            <span>{t('Product lines')}</span>
            <strong>{summary.itemCount}</strong>
            <small>
              {summary.productCount} {t('distinct products')}
            </small>
          </article>
          {summary.hasSalePrices ? (
            <article className={styles.kpiCard}>
              <span>{t('Known gross margin')}</span>
              <strong>{this.formatCurrency(summary.totalProfit)}</strong>
              <small>
                {summary.marginPercent === null ? t('Not available') : `${summary.marginPercent}%`} |{' '}
                {t('priced lines only')}
              </small>
            </article>
          ) : (
            <article className={styles.kpiCard}>
              <span>{t('Top product')}</span>
              <strong className={styles.kpiProduct}>{summary.topProduct ? summary.topProduct.name : '-'}</strong>
              <small>{summary.topProduct ? this.formatCurrency(summary.topProduct.totalSpent) : ''}</small>
            </article>
          )}
        </div>

        {summary.hasSalePrices ? (
          <p className={styles.metricNote}>
            {t('Margin uses only lines with a sale price. Revenue, cost and profit from unpriced lines are excluded.')}
          </p>
        ) : null}

        <div className={styles.dashboardGrid}>
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>{t('Spending by month')}</h2>
            <div className={styles.monthChart}>
              {summary.monthly.map(month => (
                <div className={styles.monthColumn} key={month.month}>
                  <span className={styles.monthValue}>{this.formatCurrency(month.total)}</span>
                  <div
                    className={styles.monthTrack}
                    title={`${this.formatMonth(month.month)}: ${this.formatCurrency(month.total)}`}
                  >
                    <div
                      className={styles.monthBar}
                      style={{ height: maxMonth ? `${(month.total / maxMonth) * 100}%` : '0%' }}
                    />
                  </div>
                  <span className={styles.monthLabel}>{this.formatMonth(month.month)}</span>
                  <small>
                    {month.receiptCount} {t('receipts')}
                  </small>
                </div>
              ))}
            </div>
          </section>

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>{t('Recent receipts')}</h2>
            <ul className={styles.receiptList}>
              {recentReceipts.map(receipt => (
                <li key={receipt.id}>
                  <div>
                    <strong>{receipt.merchant}</strong>
                    <span>
                      {this.formatDate(receipt.date)} {receipt.time}
                    </span>
                  </div>
                  <div>
                    <strong>{this.formatCurrency(receipt.total)}</strong>
                    <span>
                      {receipt.items.length} {t('lines')}
                    </span>
                  </div>
                  {receipt.warnings && receipt.warnings.length ? (
                    <span className={styles.warningBadge}>{t('Imported with warnings')}</span>
                  ) : null}
                  <button
                    type="button"
                    className={styles.deleteButton}
                    aria-label={`${t('Delete')} ${receipt.merchant}`}
                    onClick={() => this.deleteReceipt(receipt)}
                  >
                    {t('Delete')}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>{t('Spending by product')}</h2>
          {summary.products.length ? (
            <div className={styles.tableWrapper}>
              <table className={styles.productTable}>
                <thead>
                  <tr>
                    <th>{t('Product')}</th>
                    <th>{t('Quantity')}</th>
                    <th>{t('Purchases')}</th>
                    <th>{t('Average unit price')}</th>
                    <th>{t('Total spent')}</th>
                    {summary.hasSalePrices ? <th>{t('Gross margin')}</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {summary.products.map(product => (
                    <tr key={product.key}>
                      <td>
                        <span>{product.name}</span>
                        <div className={styles.productBarTrack} aria-hidden="true">
                          <div
                            className={styles.productBar}
                            style={{ width: maxProduct ? `${(product.totalSpent / maxProduct) * 100}%` : '0%' }}
                          />
                        </div>
                      </td>
                      <td>{this.formatQuantity(product.quantity, product.unit)}</td>
                      <td>{product.purchaseCount}</td>
                      <td>{this.formatCurrency(product.averageUnitPrice)}</td>
                      <td>
                        <strong>{this.formatCurrency(product.totalSpent)}</strong>
                      </td>
                      {summary.hasSalePrices ? (
                        <td className={product.hasSalePrices && product.profit < 0 ? styles.negative : styles.positive}>
                          {this.formatProductMargin(product)}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>{t('No product detail available.')}</p>
          )}
        </section>
      </div>
    );
  }

  render() {
    const { draft } = this.state;
    return (
      <section className={styles.page}>
        <div className={styles.heading}>
          <h2>{t('Receipts')}</h2>
          <p>{t('Turn paper receipts into reviewed expenses and product-level insights.')}</p>
        </div>
        {this.renderImportCard()}
        {draft ? this.renderReview(draft) : null}
        {this.renderDashboard()}
      </section>
    );
  }
}

const mapStateToProps = state => ({
  receipts: state.receipts || [],
  categories: state.categories || categoriesById,
});

const mapDispatchToProps = dispatch => ({
  importReceipt: draft => dispatch(receiptActions.importReceipt(draft)),
  deleteReceipt: receipt => dispatch(receiptActions.deleteReceipt(receipt)),
});

export default connect(
  mapStateToProps,
  mapDispatchToProps
)(Receipts);
