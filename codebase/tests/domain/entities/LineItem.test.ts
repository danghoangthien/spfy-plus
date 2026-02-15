import { LineItem } from '../../../src/domain/entities/LineItem';
import { Money } from '../../../src/domain/value-objects/Money';

describe('LineItem', () => {
  describe('constructor', () => {
    it('should create line item with valid data', () => {
      const lineItem = new LineItem(
        'product-1',
        'variant-1',
        Money.fromDollars(100),
        null,
        Money.fromDollars(80),
        2
      );

      expect(lineItem.productId).toBe('product-1');
      expect(lineItem.quantity).toBe(2);
    });

    it('should throw error for invalid quantity', () => {
      expect(() => {
        new LineItem(
          'product-1',
          'variant-1',
          Money.fromDollars(100),
          null,
          null,
          0
        );
      }).toThrow('Quantity must be greater than 0');
    });
  });

  describe('getOriginalPrice', () => {
    it('should return compare-at price when available and higher', () => {
      const lineItem = new LineItem(
        'product-1',
        'variant-1',
        Money.fromDollars(100),
        Money.fromDollars(120),
        null,
        1
      );

      expect(lineItem.getOriginalPrice().getAmountInDollars()).toBe(120);
    });

    it('should return base price when compare-at is not available', () => {
      const lineItem = new LineItem(
        'product-1',
        'variant-1',
        Money.fromDollars(100),
        null,
        null,
        1
      );

      expect(lineItem.getOriginalPrice().getAmountInDollars()).toBe(100);
    });

    it('should return base price when compare-at is lower', () => {
      const lineItem = new LineItem(
        'product-1',
        'variant-1',
        Money.fromDollars(100),
        Money.fromDollars(80), // Lower than base
        null,
        1
      );

      expect(lineItem.getOriginalPrice().getAmountInDollars()).toBe(100);
    });
  });

  describe('hasMemberPrice', () => {
    it('should return true when member price exists', () => {
      const lineItem = new LineItem(
        'product-1',
        'variant-1',
        Money.fromDollars(100),
        null,
        Money.fromDollars(80),
        1
      );

      expect(lineItem.hasMemberPrice()).toBe(true);
    });

    it('should return false when member price is null', () => {
      const lineItem = new LineItem(
        'product-1',
        'variant-1',
        Money.fromDollars(100),
        null,
        null,
        1
      );

      expect(lineItem.hasMemberPrice()).toBe(false);
    });
  });

  describe('isMemberPriceValid', () => {
    it('should return true when member price is valid (lower than base)', () => {
      const lineItem = new LineItem(
        'product-1',
        'variant-1',
        Money.fromDollars(100),
        null,
        Money.fromDollars(80),
        1
      );

      expect(lineItem.isMemberPriceValid()).toBe(true);
    });

    it('should return false when member price is higher than base', () => {
      const lineItem = new LineItem(
        'product-1',
        'variant-1',
        Money.fromDollars(100),
        null,
        Money.fromDollars(120),
        1
      );

      expect(lineItem.isMemberPriceValid()).toBe(false);
    });

    it('should return false when member price is null', () => {
      const lineItem = new LineItem(
        'product-1',
        'variant-1',
        Money.fromDollars(100),
        null,
        null,
        1
      );

      expect(lineItem.isMemberPriceValid()).toBe(false);
    });
  });

  describe('calculateLineTotal', () => {
    it('should calculate line total correctly', () => {
      const lineItem = new LineItem(
        'product-1',
        'variant-1',
        Money.fromDollars(100),
        null,
        null,
        3
      );

      const unitPrice = Money.fromDollars(80);
      const lineTotal = lineItem.calculateLineTotal(unitPrice);

      expect(lineTotal.getAmountInDollars()).toBe(240); // $80 * 3
    });
  });
});

