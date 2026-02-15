import { Money } from '../value-objects/Money';

/**
 * Line Item Entity
 * Represents a product line item in a cart
 */
export class LineItem {
  constructor(
    public readonly productId: string,
    public readonly variantId: string,
    public readonly basePrice: Money,
    public readonly compareAtPrice: Money | null,
    public readonly memberPrice: Money | null,
    public readonly quantity: number
  ) {
    if (quantity <= 0) {
      throw new Error('Quantity must be greater than 0');
    }
  }

  /**
   * Get the original price (compare-at if available, otherwise base price)
   */
  getOriginalPrice(): Money {
    if (this.compareAtPrice && this.compareAtPrice.isGreaterThan(this.basePrice)) {
      return this.compareAtPrice;
    }
    return this.basePrice;
  }

  /**
   * Calculate line total (price * quantity)
   */
  calculateLineTotal(unitPrice: Money): Money {
    return unitPrice.multiply(this.quantity);
  }

  /**
   * Check if member price is available
   */
  hasMemberPrice(): boolean {
    return this.memberPrice !== null;
  }

  /**
   * Check if member price is valid (not higher than base price)
   */
  isMemberPriceValid(): boolean {
    if (!this.memberPrice) {
      return false;
    }
    return !this.memberPrice.isGreaterThan(this.basePrice);
  }
}

