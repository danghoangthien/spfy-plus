import { Customer } from '../../domain/entities/Customer';
import { LineItem } from '../../domain/entities/LineItem';
import { Money } from '../../domain/value-objects/Money';

/**
 * Input DTO for pricing calculation
 */
export interface PricingInputDTO {
  customer: {
    id: string;
    isClubMember: boolean;
    isTaxExempt: boolean;
  };
  lineItems: Array<{
    productId: string;
    variantId: string;
    basePrice: number; // in cents
    compareAtPrice?: number; // in cents, optional
    memberPrice?: number; // in cents, optional
    quantity: number;
  }>;
  promoContext?: {
    discountCode?: string;
    automaticPromotions?: string[];
  };
}

/**
 * Output DTO for pricing calculation
 */
export interface PricingOutputDTO {
  lineResolutions: Array<{
    productId: string;
    variantId: string;
    quantity: number;
    unitPrice: {
      original: number; // in cents
      effective: number; // in cents
    };
    lineTotal: number; // in cents
    appliedRule: string;
    savings: number; // in cents
  }>;
  subtotal: number; // in cents
  totalSavings: number; // in cents
  appliedRules: string[];
  validationOutcomes: Array<{
    productId: string;
    hasMemberPrice: boolean;
    memberPriceValid: boolean;
    appliedRule: string;
  }>;
  displayFields: Array<{
    productId: string;
    originalPrice: number; // in cents
    effectivePrice: number; // in cents
    showOriginal: boolean;
    appliedRule: string;
  }>;
}

/**
 * Mapper to convert DTOs to domain entities
 */
export class PricingMapper {
  static toCustomer(dto: PricingInputDTO['customer']): Customer {
    return new Customer(dto.id, dto.isClubMember, dto.isTaxExempt);
  }

  static toLineItem(dto: PricingInputDTO['lineItems'][0]): LineItem {
    const basePrice = new Money(dto.basePrice);
    const compareAtPrice = dto.compareAtPrice ? new Money(dto.compareAtPrice) : null;
    const memberPrice = dto.memberPrice ? new Money(dto.memberPrice) : null;

    return new LineItem(
      dto.productId,
      dto.variantId,
      basePrice,
      compareAtPrice,
      memberPrice,
      dto.quantity
    );
  }

  static toLineItems(dtos: PricingInputDTO['lineItems']): LineItem[] {
    return dtos.map((dto) => this.toLineItem(dto));
  }
}

