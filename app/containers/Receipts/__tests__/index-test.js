import React from 'react';
import { shallow } from 'enzyme';
import { Receipts } from '..';

const defaultProps = {
  receipts: [],
  categories: {},
  importReceipt: jest.fn(),
  deleteReceipt: jest.fn(),
};

const findInput = (wrapper, id) => wrapper.find('input').filterWhere(input => input.prop('id') === id);

describe('receipt file pickers', () => {
  it('keeps PDF document and photo MIME types separate without forcing camera capture', () => {
    const wrapper = shallow(<Receipts {...defaultProps} />);
    const pdfInput = findInput(wrapper, 'receipt-pdf-file');
    const photoInput = findInput(wrapper, 'receipt-photo-file');

    expect(pdfInput).toHaveLength(1);
    expect(photoInput).toHaveLength(1);
    expect(pdfInput.prop('type')).toBe('file');
    expect(photoInput.prop('type')).toBe('file');
    expect(pdfInput.prop('accept')).toBe('application/pdf,.pdf');
    expect(pdfInput.prop('accept')).not.toContain('image/');
    expect(photoInput.prop('accept')).toBe('image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp');
    expect(photoInput.prop('accept')).not.toContain('application/pdf');
    expect(pdfInput.prop('capture')).toBeUndefined();
    expect(photoInput.prop('capture')).toBeUndefined();
    expect(pdfInput.prop('onChange')).toBe(photoInput.prop('onChange'));
    expect(wrapper.find('label[htmlFor="receipt-pdf-file"]')).toHaveLength(1);
    expect(wrapper.find('label[htmlFor="receipt-photo-file"]')).toHaveLength(1);
  });

  it('disables both pickers while a receipt is being processed', () => {
    const wrapper = shallow(<Receipts {...defaultProps} />);
    wrapper.setState({ isProcessing: true });

    expect(findInput(wrapper, 'receipt-pdf-file').prop('disabled')).toBe(true);
    expect(findInput(wrapper, 'receipt-photo-file').prop('disabled')).toBe(true);
  });
});
