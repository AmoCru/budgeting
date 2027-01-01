// @flow
import * as React from 'react';
import { connect } from 'react-redux';
import { getDefaultCategoryId, getCategories } from 'selectors/categories';
import { actions } from 'modules/transactions';
import Form from 'components/Form';
import Field from 'components/Field';
import DataSelector from 'components/DataSelector';
import type { FormData } from 'components/Form';
import { t } from 'utils/i18n';
import styles from './style.scss';

type EntryFormRowProps = {
  defaultCategoryId: string,
  categories: Object,
  setEditTransaction: Function,
  addTransaction: Function,
  deleteTransaction: Function,
  updateTransaction: Function,
  frequency?: string,
  defaultDate?: string,
};

type EntryFormRowState = {
  formData: ?FormData,
};

export class EntryFormRow extends React.Component<EntryFormRowProps, EntryFormRowState> {
  static formFields = ['id', 'categoryId', 'description', 'value', 'date', 'frequency'];

  static defaultProps = {
    frequency: undefined,
    defaultDate: undefined,
  };

  static validateForm = ({ value }) => {
    const errors = {};

    if (!value) {
      errors._error = t('You must provide a value');
    }

    return errors;
  };

  state = {
    formData: null,
  };

  handleSubmit = (values): void => {
    const { id, categoryId, description, value, date, frequency } = values;
    const transaction = {
      categoryId,
      description,
      value,
      ...(date ? { date } : {}),
      ...(frequency ? { frequency } : {}),
    };
    if (!id) {
      this.props.addTransaction(transaction);
    } else {
      this.props.updateTransaction({ id, ...transaction });
      this.props.setEditTransaction('');
    }
  };

  handleDelete = (id): void => {
    this.props.setEditTransaction('');
    this.props.deleteTransaction(id);
  };

  focusValueField = (): void => {
    if (this.valueRef) {
      this.valueRef.focus();
    }
  };

  handleSubmitSuccess = (): void => {
    const { formData } = this.state;

    // keep the chosen category but clear everything else
    if (formData) {
      formData.initializeForm({
        categoryId: formData.fields.categoryId.value,
      });
    }

    this.focusValueField();
  };

  handleSubmitFail = (): void => {
    this.focusValueField();
  };

  valueRef: ?HTMLElement;

  handleValueRefUpdate = (ref: ?HTMLElement) => {
    this.valueRef = ref;
  };

  handleFormDataChange = formData => {
    this.setState({
      formData: formData,
    });
  };

  render() {
    const { categories, defaultCategoryId, transaction, setEditTransaction, frequency, defaultDate } = this.props;
    const id = transaction ? transaction.id : '';
    const initialValues = {
      id,
      categoryId: transaction ? transaction.categoryId : defaultCategoryId,
      description: transaction ? transaction.description : '',
      value: transaction ? transaction.value : '',
      date: transaction ? transaction.date || '' : defaultDate || '',
      frequency: transaction && transaction.frequency ? transaction.frequency : frequency,
    };
    const { formData } = this.state;
    const isValid = formData && formData.valid;

    return (
      <tr className={styles.entryFormRow}>
        <td>
          <Form
            fields={EntryFormRow.formFields}
            initialValues={initialValues}
            validate={EntryFormRow.validateForm}
            onFormDataChange={this.handleFormDataChange}
            onSubmit={this.handleSubmit}
            onSubmitSuccess={this.handleSubmitSuccess}
            onSubmitFail={this.handleSubmitFail}
          >
            <div className={styles.formSection}>
              <Field component={DataSelector} name="categoryId" data={categories} />
            </div>
            <div className={styles.formSection}>
              <Field
                component={DataSelector}
                name="frequency"
                data={{ fixed: t('Fixed monthly'), specific: t('Specific') }}
              />
            </div>
            <div className={styles.formSection}>
              <Field component="input" name="date" type="date" aria-label={t('Date')} />
            </div>
            <div className={styles.formSection}>
              <Field
                component="input"
                name="description"
                type="text"
                placeholder={t('What is this for?')}
                aria-label={t('Description')}
              />
            </div>
            <div className={styles.formSection}>
              <Field
                component="input"
                name="value"
                type="number"
                step="any"
                inputMode="decimal"
                placeholder={t('Amount')}
                aria-label={t('Amount')}
                handleRef={this.handleValueRefUpdate}
              />
            </div>
            <div className={styles.formSection}>
              <Field component="input" name="id" type="hidden" value={id} />
              <button className={`submit ${styles.btn} ${styles.btnGreen}`} type="submit" disabled={!isValid}>
                {!id ? t('Add') : t('Update')}
              </button>
              {id ? (
                <>
                  <button
                    className={`cancel ${styles.btn} ${styles.btnDefault}`}
                    type="button"
                    onClick={() => setEditTransaction('')}
                  >
                    {t('Cancel')}
                  </button>
                  <button
                    className={`delete ${styles.btn} ${styles.btnRed}`}
                    type="button"
                    onClick={() => this.handleDelete(id)}
                  >
                    {t('Delete')}
                  </button>
                </>
              ) : null}
            </div>
          </Form>
        </td>
      </tr>
    );
  }
}

const mapStateToProps = state => ({
  defaultCategoryId: getDefaultCategoryId(),
  categories: getCategories(state),
});

const mapDispatchToProps = {
  addTransaction: actions.addTransaction,
  deleteTransaction: actions.deleteTransaction,
  updateTransaction: actions.updateTransaction,
};

export default connect(
  mapStateToProps,
  mapDispatchToProps
)(EntryFormRow);
