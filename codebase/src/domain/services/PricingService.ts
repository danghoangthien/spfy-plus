import { Customer } from '../entities/Customer';
import { LineItem } from '../entities/LineItem';
import { Money } from '../value-objects/Money';
import { PriceResolution } from '../value-objects/PriceResolution';
import { AppliedRuleVO, AppliedRule } from '../value-objects/AppliedRule';
import { PricingError } from '../errors/DomainError';

/**
 * Pricing Service
 * Core domain service for calculating prices
 */
export class PricingService {
  /**
   * Resolve price for a single line item
   */
  resolvePrice(lineItem: LineItem, customer: Customer): PriceResolution {
    const originalPrice = lineItem.getOriginalPrice();
    const basePrice = lineItem.basePrice;

    // Determine effective price based on eligibility
    if (customer.isEligibleForMemberPricing() && lineItem.hasMemberPrice()) {
      return this.applyMemberPricing(lineItem, originalPrice, basePrice);
    }

    if (customer.isEligibleForMemberPricing() && !lineItem.hasMemberPrice()) {
      return new PriceResolution(
        originalPrice,
        basePrice,
        AppliedRuleVO.memberPriceMissing(),
        {
          hasMemberPrice: false,
          memberPriceValid: false,
        }
      );
    }

    // Standard pricing
    return new PriceResolution(
      originalPrice,
      basePrice,
      AppliedRuleVO.standard(),
      {
        hasMemberPrice: lineItem.hasMemberPrice(),
        memberPriceValid: lineItem.isMemberPriceValid(),
      }
    );
  }

  /**
   * Apply member pricing with validation
   */
  private applyMemberPricing(
    lineItem: LineItem,
    originalPrice: Money,
    basePrice: Money
  ): PriceResolution {
    const memberPrice = lineItem.memberPrice!;

    // Validate member price is not higher than base price
    if (!lineItem.isMemberPriceValid()) {
      return new PriceResolution(
        originalPrice,
        basePrice,
        AppliedRuleVO.memberPriceInvalid(
          `Member price (${memberPrice.toString()}) is higher than base price (${basePrice.toString()})`
        ),
        {
          hasMemberPrice: true,
          memberPriceValid: false,
        }
      );
    }

    // Apply member pricing
    return new PriceResolution(
      originalPrice,
      memberPrice,
      AppliedRuleVO.memberPrice(),
      {
        hasMemberPrice: true,
        memberPriceValid: true,
      }
    );
  }

  /**
   * Calculate line total for a line item
   */
  calculateLineTotal(lineItem: LineItem, priceResolution: PriceResolution): Money {
    return priceResolution.effectivePrice.multiply(lineItem.quantity);
  }

  /**
   * Resolve prices for multiple line items (cart)
   * Optimized to avoid N+1: resolves price once per line item
   */
  resolveCartPrices(
    lineItems: LineItem[],
    customer: Customer
  ): CartPriceResolution {
    // Resolve price once per line item (avoid N+1)
    const lineResolutions = lineItems.map((item) => {
      const priceResolution = this.resolvePrice(item, customer);
      return {
        lineItem: item,
        priceResolution,
        lineTotal: this.calculateLineTotal(item, priceResolution),
      };
    });

    const subtotal = lineResolutions.reduce(
      (sum, resolution) => sum.add(resolution.lineTotal),
      new Money(0, lineItems[0]?.basePrice.getCurrency() || 'USD')
    );

    return new CartPriceResolution(lineResolutions, subtotal, customer);
  }
}

/**
 * Cart Price Resolution
 * Contains resolved prices for all line items in a cart
 */
export class CartPriceResolution {
  constructor(
    public readonly lineResolutions: LinePriceResolution[],
    public readonly subtotal: Money,
    public readonly customer: Customer
  ) {}

  /**
   * Get total savings across all items
   */
  getTotalSavings(): Money {
    return this.lineResolutions.reduce(
      (sum, resolution) => sum.add(resolution.priceResolution.getSavings().multiply(resolution.lineItem.quantity)),
      new Money(0, this.subtotal.getCurrency())
    );
  }

  /**
   * Get explanation metadata for all applied rules
   */
  getAppliedRules(): string[] {
    return this.lineResolutions.map((lr) => lr.priceResolution.appliedRule.toString());
  }

  /**
   * Get validation outcomes
   */
  getValidationOutcomes(): ValidationOutcome[] {
    return this.lineResolutions.map((lr) => ({
      productId: lr.lineItem.productId,
      validation: lr.priceResolution.validation,
      appliedRule: lr.priceResolution.appliedRule.toString(),
    }));
  }

  toJSON(): CartPriceResolutionJSON {
    return {
      lineResolutions: this.lineResolutions.map((lr) => ({
        lineItem: {
          productId: lr.lineItem.productId,
          variantId: lr.lineItem.variantId,
          quantity: lr.lineItem.quantity,
        },
        priceResolution: lr.priceResolution.toJSON(),
        lineTotal: lr.lineTotal.toJSON(),
      })),
      subtotal: this.subtotal.toJSON(),
      totalSavings: this.getTotalSavings().toJSON(),
      appliedRules: this.getAppliedRules(),
      validationOutcomes: this.getValidationOutcomes(),
      customer: {
        id: this.customer.id,
        isClubMember: this.customer.isClubMember,
        isTaxExempt: this.customer.isTaxExempt,
      },
    };
  }
}

export interface LinePriceResolution {
  lineItem: LineItem;
  priceResolution: PriceResolution;
  lineTotal: Money;
}

export interface ValidationOutcome {
  productId: string;
  validation: {
    hasMemberPrice: boolean;
    memberPriceValid: boolean;
  };
  appliedRule: string;
}

export interface CartPriceResolutionJSON {
  lineResolutions: Array<{
    lineItem: {
      productId: string;
      variantId: string;
      quantity: number;
    };
    priceResolution: any;
    lineTotal: any;
  }>;
  subtotal: any;
  totalSavings: any;
  appliedRules: string[];
  validationOutcomes: ValidationOutcome[];
  customer: {
    id: string;
    isClubMember: boolean;
    isTaxExempt: boolean;
  };
}

