import { Money } from '../../../src/domain/value-objects/Money';
import { ValidationError } from '../../../src/domain/errors/DomainError';

describe('Money', () => {
  describe('constructor', () => {
    it('should create money with valid amount', () => {
      const money = new Money(1000); // $10.00 in cents
      expect(money.getAmount()).toBe(1000);
      expect(money.getAmountInDollars()).toBe(10);
    });

    it('should throw error for negative amount', () => {
      expect(() => new Money(-100)).toThrow(ValidationError);
    });

    it('should round to integer cents', () => {
      const money = new Money(1000.5);
      expect(money.getAmount()).toBe(1001);
    });
  });

  describe('fromDollars', () => {
    it('should create money from dollars', () => {
      const money = Money.fromDollars(10.50);
      expect(money.getAmount()).toBe(1050);
      expect(money.getAmountInDollars()).toBe(10.50);
    });
  });

  describe('add', () => {
    it('should add two money amounts', () => {
      const money1 = new Money(1000);
      const money2 = new Money(500);
      const result = money1.add(money2);
      expect(result.getAmount()).toBe(1500);
    });

    it('should throw error for different currencies', () => {
      const money1 = new Money(1000, 'USD');
      const money2 = new Money(500, 'EUR');
      expect(() => money1.add(money2)).toThrow(ValidationError);
    });
  });

  describe('subtract', () => {
    it('should subtract two money amounts', () => {
      const money1 = new Money(1000);
      const money2 = new Money(300);
      const result = money1.subtract(money2);
      expect(result.getAmount()).toBe(700);
    });
  });

  describe('multiply', () => {
    it('should multiply money by factor', () => {
      const money = new Money(1000);
      const result = money.multiply(2);
      expect(result.getAmount()).toBe(2000);
    });
  });

  describe('percentage', () => {
    it('should calculate percentage', () => {
      const money = new Money(1000);
      const result = money.percentage(10);
      expect(result.getAmount()).toBe(100);
    });
  });

  describe('comparison', () => {
    it('should compare money amounts', () => {
      const money1 = new Money(1000);
      const money2 = new Money(500);
      expect(money1.isGreaterThan(money2)).toBe(true);
      expect(money2.isLessThan(money1)).toBe(true);
    });
  });
});

