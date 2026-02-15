import { PricingService, CartPriceResolution } from '../../domain/services/PricingService';
import { Customer } from '../../domain/entities/Customer';
import { LineItem } from '../../domain/entities/LineItem';
import { PricingInputDTO, PricingOutputDTO, PricingMapper } from '../dtos/PricingDTO';
import { Money } from '../../domain/value-objects/Money';

/**
 * Pricing Use Case
 * Application layer use case for pricing calculations
 */
export class PricingUseCase {
  constructor(private readonly pricingService: PricingService) {}

  /**
   * Calculate prices for a cart
   */
  calculatePrices(input: PricingInputDTO): PricingOutputDTO {
    // Convert DTOs to domain entities
    const customer = PricingMapper.toCustomer(input.customer);
    const lineItems = PricingMapper.toLineItems(input.lineItems);

    // Resolve prices using domain service
    const cartResolution = this.pricingService.resolveCartPrices(lineItems, customer);

    // Convert domain results to output DTO
    return this.toOutputDTO(cartResolution);
  }

  /**
   * Calculate price for a single line item (for testing/product page)
   */
  calculateLineItemPrice(
    customer: Customer,
    lineItem: LineItem
  ): {
    priceResolution: any;
    lineTotal: { amount: number; currency: string; amountInDollars: number };
    displayFields: any;
  } {
    const priceResolution = this.pricingService.resolvePrice(lineItem, customer);
    const lineTotal = this.pricingService.calculateLineTotal(lineItem, priceResolution);

    return {
      priceResolution: priceResolution.toJSON(),
      lineTotal: lineTotal.toJSON(),
      displayFields: priceResolution.getDisplayFields(),
    };
  }

  /**
   * Convert domain CartPriceResolution to output DTO
   */
  private toOutputDTO(cartResolution: CartPriceResolution): PricingOutputDTO {
    return {
      lineResolutions: cartResolution.lineResolutions.map((lr) => ({
        productId: lr.lineItem.productId,
        variantId: lr.lineItem.variantId,
        quantity: lr.lineItem.quantity,
        unitPrice: {
          original: lr.priceResolution.originalPrice.getAmount(),
          effective: lr.priceResolution.effectivePrice.getAmount(),
        },
        lineTotal: lr.lineTotal.getAmount(),
        appliedRule: lr.priceResolution.appliedRule.toString(),
        savings: lr.priceResolution.getSavings().multiply(lr.lineItem.quantity).getAmount(),
      })),
      subtotal: cartResolution.subtotal.getAmount(),
      totalSavings: cartResolution.getTotalSavings().getAmount(),
      appliedRules: cartResolution.getAppliedRules(),
      validationOutcomes: cartResolution.getValidationOutcomes().map((vo) => ({
        productId: vo.productId,
        hasMemberPrice: vo.validation.hasMemberPrice,
        memberPriceValid: vo.validation.memberPriceValid,
        appliedRule: vo.appliedRule,
      })),
      displayFields: cartResolution.lineResolutions.map((lr) => ({
        productId: lr.lineItem.productId,
        originalPrice: lr.priceResolution.originalPrice.getAmount(),
        effectivePrice: lr.priceResolution.effectivePrice.getAmount(),
        showOriginal: lr.priceResolution.getDisplayFields().showOriginal,
        appliedRule: lr.priceResolution.appliedRule.toString(),
      })),
    };
  }
}

