import { ValidationError } from '../errors/DomainError';

/**
 * Money Value Object
 * Represents a monetary amount with currency
 * All amounts are stored in the smallest currency unit (cents for USD)
 */
export class Money {
  private readonly amount: number; // in cents
  private readonly currency: string;

  constructor(amount: number, currency: string = 'USD') {
    if (amount < 0) {
      throw new ValidationError('Amount cannot be negative');
    }
    if (!Number.isFinite(amount)) {
      throw new ValidationError('Amount must be a valid number');
    }
    // Store as integer cents to avoid floating point issues
    this.amount = Math.round(amount);
    this.currency = currency;
  }

  /**
   * Create Money from dollars (e.g., 10.50 -> 1050 cents)
   */
  static fromDollars(dollars: number, currency: string = 'USD'): Money {
    return new Money(Math.round(dollars * 100), currency);
  }

  /**
   * Get amount in cents
   */
  getAmount(): number {
    return this.amount;
  }

  /**
   * Get amount in dollars
   */
  getAmountInDollars(): number {
    return this.amount / 100;
  }

  getCurrency(): string {
    return this.currency;
  }

  add(other: Money): Money {
    if (this.currency !== other.currency) {
      throw new ValidationError('Cannot add money with different currencies');
    }
    return new Money(this.amount + other.amount, this.currency);
  }

  subtract(other: Money): Money {
    if (this.currency !== other.currency) {
      throw new ValidationError('Cannot subtract money with different currencies');
    }
    return new Money(this.amount - other.amount, this.currency);
  }

  multiply(factor: number): Money {
    return new Money(Math.round(this.amount * factor), this.currency);
  }

  percentage(percent: number): Money {
    return new Money(Math.round((this.amount * percent) / 100), this.currency);
  }

  min(other: Money): Money {
    if (this.currency !== other.currency) {
      throw new ValidationError('Cannot compare money with different currencies');
    }
    return this.amount <= other.amount ? this : other;
  }

  max(other: Money): Money {
    if (this.currency !== other.currency) {
      throw new ValidationError('Cannot compare money with different currencies');
    }
    return this.amount >= other.amount ? this : other;
  }

  equals(other: Money): boolean {
    return this.amount === other.amount && this.currency === other.currency;
  }

  isGreaterThan(other: Money): boolean {
    if (this.currency !== other.currency) {
      throw new ValidationError('Cannot compare money with different currencies');
    }
    return this.amount > other.amount;
  }

  isLessThan(other: Money): boolean {
    if (this.currency !== other.currency) {
      throw new ValidationError('Cannot compare money with different currencies');
    }
    return this.amount < other.amount;
  }

  toString(): string {
    return `${this.currency} ${(this.amount / 100).toFixed(2)}`;
  }

  toJSON(): { amount: number; currency: string; amountInDollars: number } {
    return {
      amount: this.amount,
      currency: this.currency,
      amountInDollars: this.getAmountInDollars(),
    };
  }
}

