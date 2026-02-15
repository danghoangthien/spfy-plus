import { Money } from './Money';
import { AppliedRuleVO } from './AppliedRule';

/**
 * Price Resolution Value Object
 * Contains the result of price calculation
 */
export class PriceResolution {
  constructor(
    public readonly originalPrice: Money,
    public readonly effectivePrice: Money,
    public readonly appliedRule: AppliedRuleVO,
    public readonly validation: PriceValidation
  ) {}

  /**
   * Calculate savings (original - effective)
   */
  getSavings(): Money {
    if (this.effectivePrice.isLessThan(this.originalPrice)) {
      return this.originalPrice.subtract(this.effectivePrice);
    }
    return new Money(0, this.originalPrice.getCurrency());
  }

  /**
   * Check if member pricing was applied
   */
  hasMemberPricing(): boolean {
    return this.appliedRule.rule === 'MEMBER_PRICE';
  }

  /**
   * Get fields needed for "was X, now Y" display
   */
  getDisplayFields(): PriceDisplayFields {
    return {
      originalPrice: this.originalPrice,
      effectivePrice: this.effectivePrice,
      savings: this.getSavings(),
      showOriginal: this.hasMemberPricing() || this.originalPrice.isGreaterThan(this.effectivePrice),
      appliedRule: this.appliedRule.toString(),
    };
  }

  toJSON(): PriceResolutionJSON {
    return {
      originalPrice: this.originalPrice.toJSON(),
      effectivePrice: this.effectivePrice.toJSON(),
      appliedRule: this.appliedRule.toString(),
      validation: this.validation,
      savings: this.getSavings().toJSON(),
      displayFields: this.getDisplayFields(),
    };
  }
}

export interface PriceValidation {
  hasMemberPrice: boolean;
  memberPriceValid: boolean;
}

export interface PriceDisplayFields {
  originalPrice: { amount: number; currency: string; amountInDollars: number };
  effectivePrice: { amount: number; currency: string; amountInDollars: number };
  savings: { amount: number; currency: string; amountInDollars: number };
  showOriginal: boolean;
  appliedRule: string;
}

export interface PriceResolutionJSON {
  originalPrice: { amount: number; currency: string; amountInDollars: number };
  effectivePrice: { amount: number; currency: string; amountInDollars: number };
  appliedRule: string;
  validation: PriceValidation;
  savings: { amount: number; currency: string; amountInDollars: number };
  displayFields: PriceDisplayFields;
}

